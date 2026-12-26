import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const base = process.env.TEST_API_URL ?? 'http://127.0.0.1:3000';
const origin = process.env.APP_ORIGIN ?? 'http://localhost:5173';
const actor = 'operator-test';
const reason = 'Verificare sintetică a accesului administrativ';
const password = 'Parolă sintetică lungă pentru probă';
const updatedPassword = 'O altă parolă sintetică pentru probă';

function command(action, payload, pilot) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['apps/api/dist/admin-cli.js', action], {
      env: { ...process.env, UBOOK_ADMIN_ACTOR: actor, REGISTRATION_PILOT_EMAILS: pilot },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    child.on('error', reject);
    child.stdin.on('error', error => { if (error.code !== 'EPIPE') reject(error); });
    child.on('close', code => {
      assert.ok(!output.includes(payload.email));
      if (payload.password) assert.ok(!output.includes(payload.password));
      resolve(code);
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

async function publicRequest(action, payload, ip) {
  const headers = { Origin: origin, 'X-Forwarded-For': ip };
  const csrf = await fetch(base + '/api/auth/csrf', { headers });
  const cookie = csrf.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  const { token } = await csrf.json();
  return fetch(base + '/api/auth/' + action, {
    method: 'POST',
    headers: { ...headers, Cookie: cookie, 'X-CSRF-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

test('Administratorul dedicat se configurează și se recuperează local, cu audit și sesiuni revocate', async () => {
  const email = `${randomUUID()}@extern.invalid`;
  const pilot = `${randomUUID()}@exemplu.test`;
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const db = createPrisma(loadConfig().databaseUrl);
  const ip = `2001:db8:${randomUUID().slice(0, 4)}::1`;
  try {
    assert.equal((await publicRequest('register', { email }, ip)).status, 400);
    assert.equal(await command('creeaza', { email, reason, password: 'scurtă' }, pilot), 1);
    assert.equal(await db.account.findUnique({ where: { email } }), null);
    assert.equal(await command('creeaza', { email, reason, password }, pilot), 0);
    assert.equal(await command('creeaza', { email, reason, password }, pilot), 1);
    const dedicated = await db.account.findUniqueOrThrow({ where: { email } });
    assert.equal(dedicated.role, 'ADMINISTRATOR');
    assert.notEqual(dedicated.passwordHash, password);
    const incumbent = await db.account.create({ data: {
      email: pilot, role: 'ADMINISTRATOR', verifiedAt: new Date(), passwordHash: dedicated.passwordHash,
    } });
    const demote = { email: pilot, replacement: email, reason, confirmed: true };
    assert.equal(await command('retrogradeaza', demote, pilot), 1);
    assert.equal((await db.account.findUniqueOrThrow({ where: { id: incumbent.id } })).role, 'ADMINISTRATOR');

    const first = await publicRequest('login', { email, password }, ip);
    assert.equal(first.status, 200);
    assert.equal((await first.json()).role, 'ADMINISTRATOR');
    const cookie = first.headers.getSetCookie().map(header => header.split(';')[0]).join('; ');
    assert.equal((await fetch(base + '/api/admin/access', { headers: { Cookie: cookie } })).status, 200);
    assert.equal(await command('retrogradeaza', { ...demote, confirmed: false }, pilot), 1);
    const concurrent = await Promise.all([
      command('retrogradeaza', demote, pilot),
      command('retrogradeaza', demote, pilot),
    ]);
    assert.deepEqual(concurrent.sort(), [0, 1]);
    assert.equal((await db.account.findUniqueOrThrow({ where: { id: incumbent.id } })).role, 'STUDENT');

    assert.equal(await command('recupereaza', { email, reason, password: updatedPassword }, pilot), 0);
    assert.equal((await fetch(base + '/api/admin/access', { headers: { Cookie: cookie } })).status, 401);
    assert.equal((await publicRequest('login', { email, password }, ip)).status, 401);
    assert.equal((await publicRequest('login', { email, password: updatedPassword }, ip)).status, 200);
    const audit = await db.administrativeAction.findMany({ where: {
      accountId: { in: [dedicated.id, incumbent.id] }, actor, reason,
    } });
    assert.deepEqual(audit.map(entry => entry.action).sort(), [
      'CREARE_ADMINISTRATOR', 'RECUPERARE_ADMINISTRATOR', 'REVOCARE_ROL_ADMINISTRATOR',
    ]);
  } finally {
    const accounts = { email: { in: [email, pilot] } };
    await db.administrativeAction.deleteMany({ where: { account: accounts } });
    await db.account.deleteMany({ where: accounts });
    await db.$disconnect();
  }
});
