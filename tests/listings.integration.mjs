import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL izolează anunțurile între titulari și auditează moderarea', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Listings } = await import('../apps/api/dist/listings.js');
  const config = loadConfig();
  assert.ok(['localhost', '127.0.0.1'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const listings = new Listings({ client: db });
  const fixture = randomUUID();
  const cleanup = {
    accountIds: [],
    facultyId: undefined,
    programId: undefined,
    planId: undefined,
    disciplineId: undefined,
    entryId: undefined,
  };
  const isStatus = status => error => error.getStatus?.() === status;

  try {
    const users = [];
    for (const role of ['STUDENT', 'STUDENT', 'ADMINISTRATOR']) {
      const email = `anunturi-${randomUUID()}@exemplu.test`;
      const user = await db.account.create({ data: { email, role, verifiedAt: new Date(), passwordHash: 'sintetic-fara-autentificare' } });
      cleanup.accountIds.push(user.id);
      users.push(user);
    }
    const [owner, other, admin] = users;
    const faculty = await db.academicFaculty.create({ data: { name: 'Facultate sintetică pentru test ' + fixture } });
    cleanup.facultyId = faculty.id;
    const program = await db.academicProgram.create({ data: { facultyId: faculty.id, code: 'TEST-LISTING', name: 'Program sintetic', studyForm: 'IF', duration: 4 } });
    cleanup.programId = program.id;
    const plan = await db.curriculumPlan.create({ data: { programId: program.id, cohort: 2026, academicYear: '2026-2027', version: 'Test sintetic' } });
    cleanup.planId = plan.id;
    const discipline = await db.discipline.create({ data: { key: 'test-listing-' + fixture, name: 'Disciplină sintetică' } });
    cleanup.disciplineId = discipline.id;
    const entry = await db.curriculumEntry.create({ data: { planId: plan.id, disciplineId: discipline.id, code: 'TEST', year: 1, semester: 2, source: 'https://exemplu.test/', consultedAt: new Date() } });
    cleanup.entryId = entry.id;

    const data = { title: 'Manual sintetic ' + fixture, author: '', edition: '', description: 'Exemplu pentru test', condition: 'GOOD', entryId: entry.id, kind: 'SALE', priceCents: 2750 };
    await assert.rejects(listings.create({ ...data, entryId: randomUUID() }, owner), isStatus(400));
    await assert.rejects(listings.create({ ...data, priceCents: null }, owner), isStatus(400));
    await assert.rejects(listings.create(data, admin), isStatus(403));
    const created = await listings.create(data, owner);
    assert.equal(created.discipline.name, discipline.name);
    assert.equal(created.priceCents, 2750);
    assert.ok(!Object.hasOwn(created, 'ownerId') && !Object.hasOwn(created, 'email'));
    const visible = await listings.detail(created.id, other);
    assert.equal(visible.id, created.id);
    assert.equal(visible.own, false);
    assert.equal((await listings.detail(created.id, owner)).own, true);
    await assert.rejects(listings.edit(created.id, { ...data, priceCents: 1 }, other), isStatus(404));
    await assert.rejects(listings.withdraw(created.id, other), isStatus(404));
    await assert.rejects(listings.moderate(created.id, { status: 'HIDDEN', reason: 'Probă' }, other), isStatus(403));

    const edited = await listings.edit(created.id, { ...data, priceCents: 3000 }, owner);
    assert.equal(edited.priceCents, 3000);
    const filtered = await listings.list({ entryId: entry.id, q: fixture, year: '1', semester: '2', programCode: program.code, kind: 'SALE', sort: 'price-desc' }, 'catalog', other);
    assert.equal(filtered.total, 1);
    assert.equal(filtered.items[0].id, created.id);
    assert.equal((await listings.list({ faculty: faculty.name, programId: program.id, year: '1' }, 'catalog', other)).total, 1);
    assert.equal((await listings.list({ faculty: 'Altă facultate sintetică', programId: program.id }, 'catalog', other)).total, 0);
    assert.equal((await listings.list({ entryId: entry.id, page: '2' }, 'catalog', other)).items.length, 0);
    assert.equal((await listings.list({ entryId: entry.id }, 'mine', other)).total, 0);
    const hidden = await listings.moderate(created.id, { status: 'HIDDEN', reason: 'Moderare sintetică' }, admin);
    assert.equal(hidden.status, 'HIDDEN');
    await assert.rejects(listings.detail(created.id, other), isStatus(404));
    await assert.rejects(listings.edit(created.id, data, owner), isStatus(409));
    assert.equal((await listings.list({ entryId: entry.id, status: 'HIDDEN' }, 'admin', admin)).total, 1);
    assert.equal((await listings.moderate(created.id, { status: 'ACTIVE', reason: 'Restabilire sintetică' }, admin)).status, 'ACTIVE');
    const audit = await db.administrativeAction.findMany({ where: { listingId: created.id } });
    assert.deepEqual(audit.map(item => item.action).sort(), ['ASCUNDERE_ANUNT', 'RESTABILIRE_ANUNT']);
    assert.ok(audit.every(item => item.actor === admin.id && item.accountId === owner.id));
    await listings.withdraw(created.id, owner);
    await listings.withdraw(created.id, owner);
    assert.equal((await listings.detail(created.id, owner)).status, 'WITHDRAWN');
    assert.equal((await listings.list({ entryId: entry.id }, 'catalog', other)).total, 0);
    await db.curriculumEntry.update({ where: { id: entry.id }, data: { active: false } });
    await assert.rejects(listings.create(data, owner), isStatus(400));
  } finally {
    try {
      if (cleanup.accountIds.length) {
        await db.administrativeAction.deleteMany({ where: { accountId: { in: cleanup.accountIds } } });
        await db.listing.deleteMany({ where: { ownerId: { in: cleanup.accountIds } } });
        await db.account.deleteMany({ where: { id: { in: cleanup.accountIds } } });
      }
      for (const [id, table] of [[cleanup.entryId, db.curriculumEntry], [cleanup.planId, db.curriculumPlan],
        [cleanup.disciplineId, db.discipline], [cleanup.programId, db.academicProgram], [cleanup.facultyId, db.academicFaculty]]) {
        if (id) await table.delete({ where: { id } });
      }
    } finally {
      await db.$disconnect();
    }
  }
});
