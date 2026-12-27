import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { mail, tokenFor, tokensFor } from './mailpit.mjs';

const origin = process.env.APP_ORIGIN ?? 'http://localhost:5173';
const api = process.env.TEST_API_URL ?? 'http://127.0.0.1:3000';
const password = 'O parolă lungă pentru test';
const email = () => `${randomUUID()}@exemplu.test`;

function client(ip) {
  const cookies = new Map();
  let csrf;
  async function send(path, method = 'GET', body, protect = true) {
    const headers = { Origin: origin, Cookie: [...cookies.values()].join('; ') };
    if (ip) headers['X-Forwarded-For'] = ip;
    if (protect && csrf) headers['X-CSRF-Token'] = csrf;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${api}/api/${path}`, { method, headers, body: body && JSON.stringify(body) });
    const setCookies = response.headers.getSetCookie();
    for (const header of setCookies) {
      const pair = header.split(';')[0];
      cookies.set(pair.split('=')[0], pair);
    }
    const value = response.status === 204 ? undefined : await response.json();
    if (path === 'auth/csrf') csrf = value.token;
    return { status: response.status, value, setCookies };
  }
  return send;
}


test('Verificarea stării trece cu MySQL disponibil', async () => {
  assert.equal((await client()('health')).status, 200);
});

test('Înregistrarea fără protecția CSRF este refuzată', async () => {
  const send = client();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: email() }, false)).status, 403);
});

test('Domeniul neeligibil, inclusiv un sufix care imită domeniul, este refuzat', async () => {
  const send = client();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: 'test@exemplu.test.invalid' })).status, 400);
});

test('Parola prea scurtă și parola care depășește 72 de octeți sunt refuzate', async () => {
  const send = client();
  await send('auth/csrf');
  const address = email();
  assert.equal((await send('auth/register', 'POST', { email: address })).status, 202);
  assert.equal((await send('auth/confirm', 'POST', { token: await tokenFor(address) })).status, 200);
  for (const invalid of ['scurtă', 'ș'.repeat(37)]) {
    assert.equal((await send('auth/set-password', 'POST', { password: invalid })).status, 400);
  }
});

test('Parametrul rolului nu poate acorda drepturi administrative la înscriere', async () => {
  const send = client();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: email(), role: 'ADMINISTRATOR' })).status, 400);
});

test('Confirmarea este obligatorie și de unică folosință, iar deconectarea revocă sesiunea', async () => {
  const address = email();
  const send = client();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: address })).status, 202);
  assert.equal((await send('auth/login', 'POST', { email: address, password })).status, 401);
  const token = await tokenFor(address);
  assert.equal((await send('auth/confirm', 'POST', { token })).status, 200);
  assert.ok((await send('auth/confirm', 'POST', { token })).status >= 400);
  assert.equal((await send('auth/login', 'POST', { email: address, password })).status, 401);
  assert.equal((await send('auth/set-password', 'POST', { password })).status, 200);
  const login = await send('auth/login', 'POST', { email: address, password });
  assert.equal(login.status, 200);
  assert.deepEqual(login.value, { email: address, role: 'STUDENT' });
  assert.ok(login.setCookies.some(cookie => /HttpOnly/i.test(cookie) && /SameSite=Lax/i.test(cookie)));
  assert.deepEqual((await send('auth/session')).value, login.value);
  assert.equal((await send('admin/access')).status, 403);
  await send('auth/csrf');
  assert.equal((await send('auth/logout', 'POST')).status, 204);
  assert.equal((await send('auth/session')).status, 401);
});

test('După cinci încercări eșuate pentru același cont, următoarea cerere este limitată', async () => {
  const send = client();
  const address = email();
  await send('auth/csrf');
  for (let count = 0; count < 5; count++) {
    assert.equal((await send('auth/login', 'POST', { email: address, password })).status, 401);
  }
  assert.equal((await send('auth/login', 'POST', { email: address, password })).status, 429);
});

test('Retrimiterea invalidează linkul anterior și rămâne limitată la trei mesaje', async () => {
  const send = client();
  const address = email();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: address })).status, 202);
  const old = await tokenFor(address);
  for (let count = 0; count < 4; count++) {
    assert.equal((await send('auth/resend', 'POST', { email: address })).status, 202);
  }
  assert.equal((await send('auth/confirm', 'POST', { token: old })).status, 400);
  const search = `${mail}/api/v1/search?query=${encodeURIComponent('to:' + address)}`;
  const tokens = await tokensFor(address, 4);
  assert.equal(tokens.length, 4);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal((await (await fetch(search)).json()).messages.length, 4);
  const statuses = [];
  for (const token of tokens.filter(value => value !== old)) {
    statuses.push((await send('auth/confirm', 'POST', { token })).status);
  }
  assert.deepEqual(statuses.sort(), [200, 400, 400]);
});

test('Promovarea controlată revocă sesiunea Student și înregistrează autorul și motivul', async () => {
  const send = client();
  const address = email();
  await send('auth/csrf');
  assert.equal((await send('auth/register', 'POST', { email: address })).status, 202);
  assert.equal((await send('auth/confirm', 'POST', { token: await tokenFor(address) })).status, 200);
  assert.equal((await send('auth/set-password', 'POST', { password })).status, 200);
  assert.equal((await send('auth/login', 'POST', { email: address, password })).status, 200);

  assert.equal((await send('admin/dashboard')).status, 403);
  assert.equal((await send('admin/jurnal')).status, 403);

  const actor = 'operator-test';
  const reason = 'Verificarea integrării Hello + Login';
  await promisify(execFile)(process.execPath, ['apps/api/dist/admin-cli.js', address, reason], {
    env: { ...process.env, UBOOK_ADMIN_ACTOR: actor }
  });

  assert.equal((await send('auth/session')).status, 401);
  const administrator = await send('auth/login', 'POST', { email: address, password });
  assert.equal(administrator.status, 200);
  assert.equal(administrator.value.role, 'ADMINISTRATOR');
  assert.equal((await send('admin/access')).status, 200);
  const dashboard = await send('admin/dashboard');
  assert.equal(dashboard.status, 200);
  assert.ok(dashboard.value.utilizatori > 0);
  assert.ok(dashboard.value.activitate.some(entry => entry.actiune === 'ACORDARE_ROL_ADMINISTRATOR'));
  assert.ok(dashboard.value.activitate.every(entry => Object.keys(entry).sort().join(',') === 'actiune,data,id'));
  const jurnal = await send('admin/jurnal?page=1&action=ACORDARE_ROL_ADMINISTRATOR');
  assert.equal(jurnal.status, 200);
  assert.ok(jurnal.value.total > 0);
  assert.ok(jurnal.value.intrari.every(entry => entry.actiune === 'ACORDARE_ROL_ADMINISTRATOR'));
  assert.equal((await send('admin/jurnal?page=-1')).status, 400);

  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const db = createPrisma(loadConfig().databaseUrl);
  try {
    const entry = await db.administrativeAction.findFirstOrThrow({ where: { account: { email: address } } });
    assert.equal(entry.actor, actor);
    assert.equal(entry.reason, reason);
    assert.equal(entry.action, 'ACORDARE_ROL_ADMINISTRATOR');
    assert.ok(entry.createdAt instanceof Date);
  } finally {
    await db.$disconnect();
  }
});

test('Doar browserul care a confirmat poate alege parola și permisiunea se folosește o singură dată', async () => {
  const initiator = client();
  const recipient = client();
  const address = email();
  await Promise.all([initiator('auth/csrf'), recipient('auth/csrf')]);
  const registration = await initiator('auth/register', 'POST', { email: address });
  assert.equal(registration.status, 202);
  const duplicate = await initiator('auth/register', 'POST', { email: address });
  assert.deepEqual(duplicate.value, registration.value);
  const confirm = await recipient('auth/confirm', 'POST', { token: await tokenFor(address) });
  assert.equal(confirm.status, 200);
  assert.ok(confirm.setCookies.some(cookie => /HttpOnly/i.test(cookie) && /SameSite=Lax/i.test(cookie)));
  assert.equal((await initiator('auth/set-password', 'POST', { password })).status, 400);
  assert.equal((await recipient('auth/set-password', 'POST', { password }, false)).status, 403);
  const results = await Promise.all([
    recipient('auth/set-password', 'POST', { password }),
    recipient('auth/set-password', 'POST', { password }),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  assert.equal((await recipient('auth/session')).status, 401);
});

test('Linkul și permisiunea expirate nu pot activa un cont', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const db = createPrisma(loadConfig().databaseUrl);
  const address = email();
  const send = client();
  await send('auth/csrf');
  try {
    assert.equal((await send('auth/register', 'POST', { email: address })).status, 202);
    const old = await tokenFor(address);
    await db.pendingRegistration.update({ where: { email: address }, data: { expiresAt: new Date(0) } });
    assert.equal((await send('auth/confirm', 'POST', { token: old })).status, 400);
    assert.equal((await send('auth/resend', 'POST', { email: address })).status, 202);
    const renewed = (await tokensFor(address, 2)).find(token => token !== old);
    assert.equal((await send('auth/confirm', 'POST', { token: renewed })).status, 200);
    await db.pendingRegistration.update({ where: { email: address }, data: { expiresAt: new Date(0) } });
    assert.equal((await send('auth/set-password', 'POST', { password })).status, 400);
    assert.equal(await db.account.findUnique({ where: { email: address } }), null);
  } finally {
    await db.$disconnect();
  }
});

test('Limita de înscriere pe IP și adresă oprește emiterea mesajelor, cu același răspuns public', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const config = loadConfig();
  assert.ok(config.trustProxy, 'Rulează această suită cu API-ul de test pe loopback și TRUST_PROXY=1.');
  const db = createPrisma(config.databaseUrl);
  const octets = randomUUID().replaceAll('-', '').slice(0, 12).match(/../g).map(value => parseInt(value, 16));
  const testIp = index => `2001:db8:${octets[0]}:${octets[1]}:${octets[2]}::${index + 1}`;
  const send = client(testIp(0));
  await send('auth/csrf');
  try {
    let first;
    for (let count = 0; count <= config.registrationIpLimit; count++) {
      const address = email();
      const result = await send('auth/register', 'POST', { email: address });
      assert.equal(result.status, 202);
      first ??= result.value;
      assert.deepEqual(result.value, first);
      const pending = await db.pendingRegistration.findUnique({ where: { email: address } });
      assert.equal(!!pending, count < config.registrationIpLimit);
    }
    const address = email();
    let messageTotal = 0;
    for (let count = 0; count <= config.registrationAddressLimit; count++) {
      const request = client(testIp(count + 1));
      await request('auth/csrf');
      assert.deepEqual((await request('auth/register', 'POST', { email: address })).value, first);
      if (count < config.registrationAddressLimit) {
        messageTotal++;
        await tokensFor(address, messageTotal);
        await db.pendingRegistration.update({ where: { email: address }, data: { expiresAt: new Date(0) } });
      }
    }
    assert.equal((await tokensFor(address, messageTotal)).length, messageTotal);
    const last = await db.pendingRegistration.findUniqueOrThrow({ where: { email: address } });
    assert.equal(last.expiresAt.getTime(), 0);
  } finally {
    await db.$disconnect();
  }
});

test('Măsoară autentificarea concurentă și verifică limita atomică MySQL', async t => {
  const segment = randomUUID().slice(0, 4);
  const same = `2001:db8:${segment}::1`;
  const sharedAddress = email();
  async function measure(label, addresses, ips, expected) {
    const clients = ips.map(ip => client(ip));
    await Promise.all(clients.map(send => send('auth/csrf')));
    const runs = await Promise.all(clients.map(async (send, index) => {
      const start = performance.now();
      const result = await send('auth/login', 'POST', { email: addresses[index], password });
      return { status: result.status, ms: performance.now() - start };
    }));
    assert.deepEqual(runs.map(run => run.status).sort(), expected);
    const sorted = runs.filter(run => run.status === 401).map(run => run.ms).sort((a, b) => a - b);
    const percentile = percent => Math.round(sorted[Math.ceil(sorted.length * percent) - 1]);
    t.diagnostic(`${label}: p50=${percentile(.5)} ms, p95=${percentile(.95)} ms, ${runs.length - sorted.length} limitate.`);
  }
  await measure('IP și adresă comune', Array(8).fill(sharedAddress), Array(8).fill(same), [401, 401, 401, 401, 401, 429, 429, 429]);
  await measure('IP comun, adrese distincte', Array.from({ length: 5 }, email), Array(5).fill(same), Array(5).fill(401));
  await measure('IP-uri și adrese distincte', Array.from({ length: 5 }, email), Array.from({ length: 5 }, (_, i) => `2001:db8:${segment}::${i + 2}`), Array(5).fill(401));
});

test('Retrimiterea pentru o adresă fără înscriere nu creează un contor persistent', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { hashAttempt } = await import('../apps/api/dist/security.js');
  const config = loadConfig();
  const db = createPrisma(config.databaseUrl);
  const address = email();
  const send = client();
  await send('auth/csrf');
  try {
    assert.equal((await send('auth/resend', 'POST', { email: address })).status, 202);
    const key = hashAttempt(`resend:${address}`, config.sessionSecret);
    assert.equal(await db.authAttempt.findUnique({ where: { key } }), null);
  } finally {
    await db.$disconnect();
  }
});

test('Retenția elimină datele expirate și păstrează datele active și istoricul administrativ', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { cleanupExpired } = await import('../apps/api/dist/retention.js');
  const db = createPrisma(loadConfig().databaseUrl);
  const now = new Date();
  const offset = ms => new Date(now.getTime() + ms);
  const expired = email(), active = email();
  const hash = () => randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', '');
  const oldSession = hash(), idleSession = hash(), activeSession = hash();
  const oldCounter = hash(), activeCounter = hash();
  const account = await db.account.create({ data: { email: email(), passwordHash: 'sintetic', verifiedAt: now } });
  try {
    await db.pendingRegistration.createMany({ data: [{ email: expired, expiresAt: offset(-1) }, { email: active, expiresAt: offset(60_000) }] });
    await db.verificationToken.create({ data: { accountId: account.id, tokenHash: hash(), expiresAt: offset(-1) } });
    await db.session.createMany({ data: [
      { tokenHash: oldSession, accountId: account.id, expiresAt: offset(-1), lastActivityAt: now },
      { tokenHash: idleSession, accountId: account.id, expiresAt: offset(60_000), lastActivityAt: offset(-31 * 60_000) },
      { tokenHash: activeSession, accountId: account.id, expiresAt: offset(60_000), lastActivityAt: now },
    ] });
    await db.authAttempt.createMany({ data: [
      { key: oldCounter, windowStart: offset(-61 * 60_000), count: 1 },
      { key: activeCounter, windowStart: offset(-59 * 60_000), count: 1 },
    ] });
    const audit = await db.administrativeAction.create({ data: { accountId: account.id, actor: 'test', action: 'TEST', reason: 'date sintetice' } });
    await cleanupExpired(db, now);
    assert.equal(await db.pendingRegistration.findUnique({ where: { email: expired } }), null);
    assert.ok(await db.pendingRegistration.findUnique({ where: { email: active } }));
    assert.equal(await db.verificationToken.findUnique({ where: { accountId: account.id } }), null);
    for (const tokenHash of [oldSession, idleSession]) assert.equal(await db.session.findUnique({ where: { tokenHash } }), null);
    assert.ok(await db.session.findUnique({ where: { tokenHash: activeSession } }));
    assert.equal(await db.authAttempt.findUnique({ where: { key: oldCounter } }), null);
    assert.ok(await db.authAttempt.findUnique({ where: { key: activeCounter } }));
    assert.ok(await db.administrativeAction.findUnique({ where: { id: audit.id } }));
    await cleanupExpired(db, now);
    assert.ok(await db.account.findUnique({ where: { id: account.id } }));
  } finally {
    await db.administrativeAction.deleteMany({ where: { accountId: account.id } });
    await db.account.delete({ where: { id: account.id } });
    await db.pendingRegistration.deleteMany({ where: { email: { in: [expired, active] } } });
    await db.authAttempt.deleteMany({ where: { key: { in: [oldCounter, activeCounter] } } });
    await db.$disconnect();
  }
});

import "./admin-cli.integration.mjs";
