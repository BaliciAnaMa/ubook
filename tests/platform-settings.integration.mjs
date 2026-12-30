import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const hour = 3_600_000;

test('MySQL păstrează configurările autorizate, le auditează și le folosește pentru rezervări și schimburi', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Exchanges } = await import('../apps/api/dist/exchanges.js');
  const { PlatformSettings } = await import('../apps/api/dist/platform-settings.js');
  const { Reservations } = await import('../apps/api/dist/reservations.js');
  const config = loadConfig();
  assert.ok(['localhost', '127.0.0.1'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');

  const db = createPrisma(config.databaseUrl);
  const settings = new PlatformSettings({ client: db });
  const reservations = new Reservations({ client: db });
  const exchanges = new Exchanges({ client: db });
  const before = await db.platformConfiguration.findUnique({ where: { id: 1 } });
  const base = randomUUID();
  const users = [];
  const listings = [];
  const data = {};
  let changed = false;
  const values = { reservationHours: 9, exchangeConfirmationHours: 5, exchangeMaxLength: 2, reason: 'Verificare MySQL' };
  try {
    for (const role of ['ADMINISTRATOR', 'STUDENT', 'STUDENT', 'STUDENT']) {
      users.push(await db.account.create({ data: {
        email: `setari-${users.length}-${base}@exemplu.test`, role,
        verifiedAt: new Date(), passwordHash: 'fixture-fara-acces',
      } }));
    }
    const [admin, owner, buyer, third] = users;
    await assert.rejects(settings.write(owner.email, values), error => error.getStatus?.() === 403);
    assert.deepEqual(await db.platformConfiguration.findUnique({ where: { id: 1 } }), before);
    changed = true;
    await settings.write(admin.email, values);
    const { reason, ...stored } = values;
    assert.deepEqual(await (new PlatformSettings({ client: db })).read(), stored);

    data.faculty = await db.academicFaculty.create({ data: { name: 'Facultate sintetică ' + base } });
    data.program = await db.academicProgram.create({ data: { facultyId: data.faculty.id, code: 'TEST-S', name: 'Program sintetic', studyForm: 'IF', duration: 4 } });
    data.plan = await db.curriculumPlan.create({ data: { programId: data.program.id, cohort: 2026, academicYear: '2026-2027', version: 'Test' } });
    data.discipline = await db.discipline.create({ data: { key: base, name: 'Disciplină sintetică' } });
    data.entry = await db.curriculumEntry.create({ data: { planId: data.plan.id, disciplineId: data.discipline.id, code: 'S.01', year: 1, semester: 1, source: 'https://exemplu.test/', consultedAt: new Date() } });

    async function add(ownerId, kind, title) {
      const listing = await db.listing.create({ data: { entryId: data.entry.id, ownerId, title, author: '', edition: '', description: 'Verificare configurări', kind, condition: 'GOOD' } });
      listings.push(listing.id);
      return listing;
    }
    const offered = await add(owner.id, 'FREE', 'Material rezervabil ' + base);
    const startReservation = Date.now();
    const reservation = await reservations.create(offered.id, buyer);
    assert.ok(Math.abs(reservation.expiresAt.getTime() - startReservation - 9 * hour) < 10_000);

    for (const [index, student] of [owner, buyer, third].entries()) {
      const title = 'Schimb ' + base + '-' + index;
      await add(student.id, 'EXCHANGE', title);
      await db.wishlistItem.create({ data: { ownerId: [buyer, third, owner][index].id, entryId: data.entry.id, keyword: title } });
    }

    await exchanges.tick();
    const cycleWhere = { legs: { some: { listingId: { in: listings } } } };
    assert.equal(await db.exchangeProposal.count({ where: cycleWhere }), 0);
    await settings.write(admin.email, { ...values, reservationHours: 10, exchangeMaxLength: 3 });
    const startExchange = Date.now();
    await exchanges.tick();
    const cycle = await db.exchangeProposal.findFirstOrThrow({ where: cycleWhere, include: { legs: true } });
    assert.equal(cycle.legs.length, 3);
    assert.ok(Math.abs(cycle.expiresAt.getTime() - startExchange - 5 * hour) < 10_000);
    assert.equal((await db.reservation.findUniqueOrThrow({ where: { id: reservation.id } })).expiresAt.getTime(), reservation.expiresAt.getTime());
    const audit = await db.administrativeAction.findMany({ where: { accountId: admin.id, action: 'ACTUALIZARE_CONFIGURARI' } });
    assert.equal(audit.length, 2);
    assert.ok(audit.every(item => item.actor === admin.id && item.reason.includes(reason)));
  } finally {
    if (changed) {
      if (before) await db.platformConfiguration.update({ where: { id: 1 }, data: before });
      else await db.platformConfiguration.deleteMany({ where: { id: 1 } });
    }
    const cycles = await db.exchangeLeg.findMany({ where: { listingId: { in: listings } }, select: { proposalId: true } });
    const proposalIds = [...new Set(cycles.map(cycle => cycle.proposalId))];
    await db.exchangeLeg.deleteMany({ where: { proposalId: { in: proposalIds } } });
    await db.exchangeProposal.deleteMany({ where: { id: { in: proposalIds } } });
    await db.reservation.deleteMany({ where: { listingId: { in: listings } } });
    await db.matchNotification.deleteMany({ where: { listingId: { in: listings } } });
    await db.listing.deleteMany({ where: { id: { in: listings } } });
    if (data.entry) {
      await db.wishlistItem.deleteMany({ where: { entryId: data.entry.id } });
      await db.curriculumEntry.delete({ where: { id: data.entry.id } });
    }
    if (data.discipline) await db.discipline.delete({ where: { id: data.discipline.id } });
    if (data.plan) await db.curriculumPlan.delete({ where: { id: data.plan.id } });
    if (data.program) await db.academicProgram.delete({ where: { id: data.program.id } });
    if (data.faculty) await db.academicFaculty.delete({ where: { id: data.faculty.id } });
    await db.administrativeAction.deleteMany({ where: { accountId: { in: users.map(user => user.id) } } });
    await db.account.deleteMany({ where: { id: { in: users.map(user => user.id) } } });
    await db.$disconnect();
  }
});
