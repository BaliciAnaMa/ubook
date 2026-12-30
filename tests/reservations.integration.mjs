import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL serializează rezervările, eliberează la expirare și cere ambele confirmări', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Listings } = await import('../apps/api/dist/listings.js');
  const { Reservations } = await import('../apps/api/dist/reservations.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const reservations = new Reservations({ client: db });
  const catalog = new Listings({ client: db });
  const key = randomUUID();
  const users = [];
  const data = {};
  const hasStatus = status => error => error.getStatus?.() === status;

  try {
    for (const name of ['titular', 'coleg', 'alt-coleg']) {
      users.push(await db.account.create({ data: { email: name + '-' + key + '@exemplu.test', verifiedAt: new Date(), passwordHash: 'fixture-fara-acces' } }));
    }
    const [owner, first, second] = users;
    data.faculty = await db.academicFaculty.create({ data: { name: key } });
    data.program = await db.academicProgram.create({ data: { facultyId: data.faculty.id, code: 'TEST-R', name: 'Program sintetic', studyForm: 'IF', duration: 4 } });
    data.plan = await db.curriculumPlan.create({ data: { programId: data.program.id, cohort: 2026, academicYear: '2026-2027', version: 'Test' } });
    data.discipline = await db.discipline.create({ data: { key, name: 'Disciplină sintetică' } });
    data.entry = await db.curriculumEntry.create({ data: { planId: data.plan.id, disciplineId: data.discipline.id, code: 'R.01', year: 1, semester: 1, source: 'https://exemplu.test/', consultedAt: new Date() } });
    data.listing = await db.listing.create({ data: { entryId: data.entry.id, ownerId: owner.id, title: 'Material sintetic', author: '', edition: '', description: 'Verificare MySQL', kind: 'FREE', condition: 'GOOD' } });

    const id = data.listing.id;
    const results = await Promise.allSettled([reservations.create(id, first), reservations.create(id, second)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.find(result => result.status === 'rejected').reason.getStatus(), 409);
    const winner = results[0].status === 'fulfilled' ? first : second;
    const other = winner === first ? second : first;
    const initial = results.find(result => result.status === 'fulfilled').value;
    assert.equal((await reservations.create(id, winner)).id, initial.id);
    await assert.rejects(reservations.transition(initial.id, 'confirm', other), hasStatus(404));
    await assert.rejects(catalog.withdraw(id, owner), hasStatus(409));
    assert.equal((await catalog.detail(id, winner)).reserved, true);
    assert.equal((await reservations.list(winner)).totalActive, 1);

    await db.reservation.update({ where: { id: initial.id }, data: { expiresAt: new Date(0) } });
    assert.equal((await reservations.list(winner)).items[0].status, 'EXPIRED');
    const replacement = await reservations.create(id, other);
    const confirmations = await Promise.all([reservations.transition(replacement.id, 'confirm', owner), reservations.transition(replacement.id, 'confirm', other)]);
    assert.deepEqual(confirmations.map(item => item.status).sort(), ['ACTIVE', 'DELIVERED']);
    assert.equal((await db.listing.findUniqueOrThrow({ where: { id } })).status, 'DELIVERED');
    await assert.rejects(reservations.create(id, winner), hasStatus(404));
  } finally {
    if (data.listing) {
      await db.reservation.deleteMany({ where: { listingId: data.listing.id } });
      await db.listing.delete({ where: { id: data.listing.id } });
    }
    if (data.entry) await db.curriculumEntry.delete({ where: { id: data.entry.id } });
    if (data.discipline) await db.discipline.delete({ where: { id: data.discipline.id } });
    if (data.plan) await db.curriculumPlan.delete({ where: { id: data.plan.id } });
    if (data.program) await db.academicProgram.delete({ where: { id: data.program.id } });
    if (data.faculty) await db.academicFaculty.delete({ where: { id: data.faculty.id } });
    await db.account.deleteMany({ where: { id: { in: users.map(user => user.id) } } });
    await db.$disconnect();
  }
});
