import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import bcrypt from 'bcrypt';

const api = process.env.TEST_API_URL ?? 'http://127.0.0.1:3000';
const password = 'Parolă de test pentru administrarea conturilor';

function browser(origin) {
  const cookies = new Map();
  let csrf;
  return async (path, method = 'GET', body, protect = true) => {
    const headers = { Origin: origin, Cookie: [...cookies.values()].join('; ') };
    if (protect && csrf) headers['X-CSRF-Token'] = csrf;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${api}/api/${path}`, { method, headers, body: body && JSON.stringify(body) });
    for (const value of response.headers.getSetCookie()) {
      const pair = value.split(';')[0];
      cookies.set(pair.split('=')[0], pair);
    }
    const data = await response.json();
    if (path === 'auth/csrf') csrf = data.token;
    return { status: response.status, data };
  };
}

test('Administratorul filtrează, suspendă și reactivează cu revocare de sesiuni și audit', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const config = loadConfig();
  assert.ok(['localhost', '127.0.0.1'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const marker = randomUUID();
  const users = [];
  const passwordHash = await bcrypt.hash(password, 10);
  const change = { action: 'SUSPEND', reason: 'Verificare administrare conturi' };
  try {
    for (const role of ['ADMINISTRATOR', 'STUDENT', 'ADMINISTRATOR']) {
      users.push(await db.account.create({ data: {
        email: `${marker}-${users.length}@exemplu.test`, passwordHash, role, verifiedAt: new Date(),
      } }));
    }
    const [admin, student, otherAdmin] = users;
    const studentSession = browser(config.appOrigin);
    const adminSession = browser(config.appOrigin);
    for (const [send, account] of [[studentSession, student], [adminSession, admin]]) {
      assert.equal((await send('auth/csrf')).status, 200);
      assert.equal((await send('auth/login', 'POST', { email: account.email, password })).status, 200);
    }

    assert.equal((await studentSession('admin/users')).status, 403);
    assert.equal((await studentSession(`admin/users/${admin.id}`, 'PATCH', change)).status, 403);
    assert.equal((await adminSession(`admin/users/${student.id}`, 'PATCH', change, false)).status, 403);
    assert.equal((await adminSession(`admin/users/${admin.id}`, 'PATCH', change)).status, 409);
    assert.equal((await adminSession(`admin/users/${student.id}`, 'PATCH', { ...change, reason: ' ' })).status, 400);
    const filtered = await adminSession(`admin/users?q=${marker.toUpperCase()}&role=STUDENT&status=active`);
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.total, 1);
    assert.deepEqual(filtered.data.items.map(({ email, role, status }) => ({ email, role, status })),
      [{ email: student.email, role: 'STUDENT', status: 'active' }]);
    assert.ok(!JSON.stringify(filtered.data).includes(passwordHash));
    const paged = await adminSession(`admin/users?q=${marker}&page=2`);
    assert.equal(paged.data.total, 3);
    assert.deepEqual(paged.data.items, []);

    assert.equal((await adminSession(`admin/users/${student.id}`, 'PATCH', change)).status, 200);
    assert.equal((await studentSession('auth/session')).status, 401);
    assert.equal(await db.session.count({ where: { accountId: student.id } }), 0);
    assert.equal((await studentSession('auth/login', 'POST', { email: student.email, password })).status, 401);
    assert.equal((await adminSession(`admin/users?q=${marker}&status=suspended`)).data.total, 1);
    assert.equal((await adminSession(`admin/users/${student.id}`, 'PATCH', { ...change, action: 'REACTIVATE' })).status, 200);
    assert.equal((await studentSession('auth/session')).status, 401);
    assert.equal((await studentSession('auth/login', 'POST', { email: student.email, password })).status, 200);

    const journal = await adminSession('admin/jurnal?action=SUSPENDARE_CONT');
    assert.equal(journal.status, 200);
    assert.ok(journal.data.intrari.some(entry => entry.actor.id === admin.id &&
      entry.entitate.tip === 'CONT' && entry.entitate.id === student.id && entry.motiv === change.reason));

    const parallelSession = browser(config.appOrigin);
    await parallelSession('auth/csrf');
    assert.equal((await parallelSession('auth/login', 'POST', { email: otherAdmin.email, password })).status, 200);
    const decisions = await Promise.all([
      adminSession(`admin/users/${otherAdmin.id}`, 'PATCH', change),
      parallelSession(`admin/users/${admin.id}`, 'PATCH', change),
    ]);
    assert.equal(decisions.filter(({ status }) => status === 200).length, 1);
    assert.ok(decisions.every(({ status }) => [200, 401, 403].includes(status)));
    assert.equal(await db.account.count({ where: { id: { in: [admin.id, otherAdmin.id] }, suspendedAt: null } }), 1);
  } finally {
    const ids = users.map(user => user.id);
    await db.administrativeAction.deleteMany({ where: { accountId: { in: ids } } });
    await db.account.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
