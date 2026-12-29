import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL permite o singură evaluare fiecărui participant după predarea bilaterală', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Ratings } = await import('../apps/api/dist/ratings.js');
  const { Reservations } = await import('../apps/api/dist/reservations.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const reservations = new Reservations({ client: db });
  const ratings = new Ratings({ client: db });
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
    const reservation = await reservations.create(id, first);
    const input = { reservationId: reservation.id, score: 5 };
    await assert.rejects(ratings.status(reservation.id, second), hasStatus(404));
    await assert.rejects(ratings.create(input, second), hasStatus(404));
    await assert.rejects(ratings.create(input, first), hasStatus(409));
    await reservations.transition(reservation.id, 'confirm', owner);
    await assert.rejects(ratings.create(input, first), hasStatus(409));
    await reservations.transition(reservation.id, 'confirm', first);
    assert.deepEqual(await ratings.status(reservation.id, first), { canRate: true, givenScore: null });

    const results = await Promise.allSettled([ratings.create(input, first), ratings.create(input, first)]);
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(results.find(result => result.status === 'rejected').reason.getStatus(), 409);
    assert.deepEqual(await ratings.status(reservation.id, first), { canRate: false, givenScore: 5 });
    assert.deepEqual(await ratings.create({ ...input, score: 4 }, owner), { canRate: false, givenScore: 4 });
    await assert.rejects(ratings.listing(id, second), hasStatus(404));
    assert.deepEqual(await ratings.listing(id, owner), { average: 5, count: 1 });
    data.otherListing = await db.listing.create({
      data: {
        entryId: data.entry.id, ownerId: owner.id, title: 'Alt material sintetic', author: '', edition: '',
        description: 'Verificare agregat anonim', kind: 'FREE', condition: 'GOOD',
      },
    });
    assert.deepEqual(await ratings.listing(data.otherListing.id, second), { average: 5, count: 1 });
  } finally {
    if (data.otherListing) await db.listing.delete({ where: { id: data.otherListing.id } });
    if (data.listing) {
      await db.rating.deleteMany({ where: { reservation: { listingId: data.listing.id } } });
      await db.reservation.deleteMany({ where: { listingId: data.listing.id } });
      await db.listing.delete({ where: { id: data.listing.id } });
    }
    if (data.entry) await db.curriculumEntry.delete({ where: { id: data.entry.id } });
    if (data.discipline) await db.discipline.delete({ where: { id: data.discipline.id } });
    if (data.plan) await db.curriculumPlan.delete({ where: { id: data.plan.id } });
    if (data.program) await db.academicProgram.delete({ where: { id: data.program.id } });
    if (data.faculty) await db.academicFaculty.delete({ where: { id: data.faculty.id } });
    if (users.length) await db.account.deleteMany({ where: { id: { in: users.map(user => user.id) } } });
    await db.$disconnect();
  }
});
