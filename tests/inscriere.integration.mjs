import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL serializează cota de mesaje pentru înscriere și retrimitere, inclusiv între instanțe API', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Auth } = await import('../apps/api/dist/auth.js');
  const config = loadConfig();
  assert.equal(new URL(config.appOrigin).hostname, 'localhost');
  assert.ok(['localhost', '127.0.0.1'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const batch = randomUUID();
  const addresses = [0, 1, 2].map(n => `cota-${n}-${batch}@exemplu.test`);
  try {
    const existing = await db.verificationMailReservation.count({
      where: { createdAt: { gt: new Date(Date.now() - 86_400_000) } },
    });
    const limited = { ...config, registrationEmailLimit: existing + 2 };
    const first = new Auth({ client: db }, limited);
    const second = new Auth({ client: db }, limited);
    const attempts = await Promise.allSettled(addresses.map((address, i) =>
      (i % 2 ? first : second).register(address, `2001:db8:${batch.slice(0, 4)}::${i + 1}`),
    ));
    assert.equal(attempts.filter(attempt => attempt.status === 'fulfilled').length, 2);
    const refused = attempts.find(attempt => attempt.status === 'rejected');
    assert.equal(refused?.reason.getStatus(), 429);
    const pending = await db.pendingRegistration.findMany({ where: { email: { in: addresses } } });
    assert.equal(pending.length, 2);
    const candidate = pending[0];
    const restarted = new Auth({ client: db }, limited);
    await assert.rejects(restarted.resend(candidate.email), error => error.getStatus() === 429);
    const after = await db.pendingRegistration.findUniqueOrThrow({ where: { email: candidate.email } });
    assert.equal(after.verificationHash, candidate.verificationHash);
    assert.equal(after.expiresAt.getTime(), candidate.expiresAt.getTime());
    await assert.rejects(restarted.register("student@exemplu.test.invalid", "2001:db8::1"), /domeniu acceptat/);
  } finally {
    await db.pendingRegistration.deleteMany({ where: { email: { in: addresses } } });
    await db.$disconnect();
  }
});


test('MySQL păstrează o singură înscriere la concurență și revenirea la pilot închide restul adreselor', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Auth } = await import('../apps/api/dist/auth.js');
  const config = loadConfig();
  assert.equal(new URL(config.appOrigin).hostname, 'localhost');
  assert.ok(['localhost', '127.0.0.1'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const batch = randomUUID();
  const accepted = `acceptata-${batch}@exemplu.test`;
  const blocked = `respinsa-${batch}@exemplu.test`;
  try {
    const open = new Auth({ client: db }, { ...config, pilotEmails: undefined });
    const other = new Auth({ client: db }, { ...config, pilotEmails: undefined });
    const before = await db.verificationMailReservation.count();
    const ipPrefix = `2001:db8:${batch.slice(0, 4)}`;
    await Promise.all([open.register(accepted, `${ipPrefix}::1`), other.register(accepted, `${ipPrefix}::2`)]);
    assert.equal(await db.pendingRegistration.count({ where: { email: accepted } }), 1);
    assert.equal(await db.verificationMailReservation.count(), before + 1);
    const pilot = new Auth({ client: db }, { ...config, pilotEmails: new Set([accepted]) });
    await pilot.register(blocked, `${ipPrefix}::3`);
    assert.equal(await db.pendingRegistration.count({ where: { email: blocked } }), 0);
    assert.equal(await db.verificationMailReservation.count(), before + 1);
  } finally {
    await db.pendingRegistration.deleteMany({ where: { email: { in: [accepted, blocked] } } });
    await db.$disconnect();
  }
});
