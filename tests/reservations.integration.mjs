import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL serializează rezervările, eliberează la expirare și cere ambele confirmări', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Listings } = await import('../apps/api/dist/listings.js');
  const { Reservations } = await import('../apps/api/dist/reservations.js');
  const { Reports } = await import('../apps/api/dist/reports.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const reservations = new Reservations({ client: db });
  const catalog = new Listings({ client: db });
  const reports = new Reports({ client: db });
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

    for (const release of [false, true]) {
      const fixture = await db.listing.create({ data: { entryId: data.entry.id, ownerId: owner.id, title: 'Material cu predare de clarificat', author: '', edition: '', description: 'Verificare MySQL', kind: 'FREE', condition: 'GOOD' } });
      (data.additionalListings ??= []).push(fixture.id);
      const pending = await reservations.create(fixture.id, first);
      const [confirmed, awaiting] = release ? [first, owner] : [owner, first];
      await reservations.transition(pending.id, 'confirm', confirmed);
      await db.reservation.update({ where: { id: pending.id }, data: { expiresAt: new Date(0) } });
      const queue = await reservations.list(awaiting);
      const item = queue.items.find(row => row.id === pending.id);
      assert.equal(item.status, 'IN_REVIEW');
      assert.equal(item.noticeUnread, true);
      assert.equal(queue.totalHandoverNotices, 1);
      assert.equal(queue.totalActive, 1);
      assert.equal((await reservations.list(confirmed)).totalHandoverNotices, 0);
      await assert.rejects(reservations.markNoticeRead(pending.id, second), hasStatus(404));
      await reservations.markNoticeRead(pending.id, awaiting);
      assert.equal((await reservations.list(awaiting)).totalHandoverNotices, 0);
      await assert.rejects(reservations.create(fixture.id, second), hasStatus(409));
      await assert.rejects(reservations.transition(pending.id, 'cancel', first), hasStatus(409));
      await assert.rejects(catalog.withdraw(fixture.id, owner), hasStatus(409));
      assert.equal((await catalog.detail(fixture.id, second)).reserved, true);

      if (release) {
        const admin = await db.account.create({ data: { email: `moderare-${key}@exemplu.test`, role: 'ADMINISTRATOR', verifiedAt: new Date(), passwordHash: 'fixture-fara-acces' } });
        users.push(admin);
        await assert.rejects(reservations.report(pending.id, { reason: 'Cerere externă' }, second), hasStatus(404));
        const report = await reservations.report(pending.id, { reason: 'Materialul nu a fost preluat' }, owner);
        assert.equal((await reservations.report(pending.id, { reason: 'Raport duplicat' }, owner)).id, report.id);
        assert.notEqual((await reservations.report(pending.id, { reason: 'Predare contestată' }, first)).id, report.id);
        await reports.close(admin, report.id, { status: 'RESOLVED', resolution: 'Materialul nu a fost predat', releaseReservation: true });
        assert.equal((await catalog.detail(fixture.id, second)).reserved, false);
        assert.equal((await reservations.list(first)).items.find(row => row.id === pending.id).status, 'CANCELLED');
        const audit = await db.administrativeAction.findFirst({ where: { reportId: report.id, action: 'ELIBERARE_REZERVARE' } });
        assert.equal(audit?.actor, admin.id);
        await reservations.create(fixture.id, second);
      } else {
        // O rezervare istorică duplicată cere clarificare înainte de a închide predarea.
        const legacy = await db.reservation.create({ data: { listingId: fixture.id, borrowerId: second.id, expiresAt: new Date(Date.now() + 60_000) } });
        await assert.rejects(reservations.transition(pending.id, 'confirm', first), hasStatus(409));
        await db.reservation.delete({ where: { id: legacy.id } });
        assert.equal((await reservations.transition(pending.id, 'confirm', first)).status, 'DELIVERED');
        assert.equal((await db.listing.findUniqueOrThrow({ where: { id: fixture.id } })).status, 'DELIVERED');
      }
    }
  } finally {
    if (data.additionalListings?.length) {
      const listingId = { in: data.additionalListings };
      await db.administrativeAction.deleteMany({ where: { listingId } });
      await db.report.deleteMany({ where: { listingId } });
      await db.reservation.deleteMany({ where: { listingId } });
      await db.listing.deleteMany({ where: { id: listingId } });
    }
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
