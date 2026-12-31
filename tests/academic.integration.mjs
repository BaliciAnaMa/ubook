import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL păstrează contextul academic, blochează conflictele și împiedică importurile duplicate', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { AcademicService, importCurriculum } = await import('../apps/api/dist/academic.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const academic = new AcademicService({ client: db });
  const id = randomUUID();
  const entry = {
    faculty: 'Facultate sintetică ' + id, programCode: 'TEST', program: 'Program sintetic', studyForm: 'IF',
    duration: 4, cohort: 2023, academicYear: '2026–2027', version: '1', disciplineKey: id, name: 'Disciplină sintetică',
    code: 'TEST.001', year: 4, semester: 1, credits: 4, source: 'https://inginerie.ulbsibiu.ro/',
    consultedAt: '2026-12-27', bibliography: [{
      title: 'Referință sintetică', author: null, edition: null, publicationYear: null,
      publisher: null, category: null, source: 'https://inginerie.ulbsibiu.ro/',
    }],
  };
  const email = id + '@exemplu.test';
  try {
    const owner = await db.account.create({ data: {
      email, role: 'ADMINISTRATOR', passwordHash: 'indisponibil pentru autentificare', verifiedAt: new Date(),
    } });
    const academicAudit = { accountId: owner.id, action: 'IMPORT_PROGRAMA' };
    const preview = await importCurriculum(db, { entries: [entry], preview: true }, { email });
    assert.equal(preview.created, 1);
    assert.equal(await db.academicFaculty.count({ where: { name: entry.faculty } }), 0);
    assert.equal(await db.administrativeAction.count({ where: academicAudit }), 0);
    const repeated = await Promise.all([1, 2].map(() => importCurriculum(db, { entries: [entry], preview: false }, { email })));
    assert.equal(await db.administrativeAction.count({ where: academicAudit }), 1);
    assert.equal(repeated.reduce((count, result) => count + result.created, 0), 1);
    assert.equal(repeated.reduce((count, result) => count + result.unchanged, 0), 1);
    const listing = await academic.list({ faculty: entry.faculty, program: 'TEST', year: '4', semester: '1', q: 'TEST.001' });
    assert.equal(listing.total, 1);
    const inserted = listing.items[0];
    assert.deepEqual([inserted.cohort, inserted.year, inserted.semester], [2023, 4, 1]);
    const program = listing.academicPrograms.find(item => item.faculty === entry.faculty);
    assert.ok(program?.id);
    assert.equal(program.duration, 4);
    assert.equal((await academic.list({ programId: program.id, year: '4' })).items[0].id, inserted.id);
    assert.deepEqual((await academic.list({ programId: program.id, year: '4', semester: '2' })).availableSemesters, [1]);
    assert.equal((await academic.list({ programId: program.id, year: '5' })).total, 0);
    await assert.rejects(() => importCurriculum(db, { entries: [{ ...entry, credits: 3 }], preview: false }), e => e.getStatus() === 409);
    const empty = await academic.detail(inserted.id);
    assert.equal(empty.averagePriceCents, null);
    assert.equal(empty.bibliography.length, 1);
    const common = {
      entryId: inserted.id, ownerId: owner.id, title: 'Material sintetic', author: 'Exemplu',
      edition: '1', description: 'Material sintetic pentru verificarea mediei', condition: 'GOOD',
    };
    await db.listing.createMany({ data: [
      { ...common, kind: 'SALE', priceCents: 1000 },
      { ...common, kind: 'SALE', priceCents: 1401 },
      { ...common, kind: 'SALE', priceCents: 99999, status: 'HIDDEN' },
      { ...common, kind: 'FREE', priceCents: null },
    ] });
    const detail = await academic.detail(inserted.id);
    assert.equal(detail.materialsTotal, 3);
    assert.equal(detail.pricedMaterials, 2);
    assert.equal(detail.averagePriceCents, 1201);
    await academic.setActive(inserted.id, { active: false, reason: 'Test sintetic' }, { email });
    assert.equal((await academic.list({ faculty: entry.faculty })).total, 0);
    assert.equal((await academic.list({ faculty: entry.faculty }, true)).total, 1);
    assert.equal(await db.listing.count({ where: { entryId: inserted.id } }), 4);
    assert.equal(await db.administrativeAction.count({ where: { accountId: owner.id, action: 'DEZACTIVARE_DISCIPLINA' } }), 1);
  } finally {
    await db.administrativeAction.deleteMany({ where: { account: { email } } });
    await db.listing.deleteMany({ where: { owner: { email } } });
    await db.account.deleteMany({ where: { email } });
    const discipline = { key: id.toUpperCase() };
    await db.curriculumBibliography.deleteMany({ where: { entry: { discipline } } });
    await db.curriculumEntry.deleteMany({ where: { discipline } });
    await db.discipline.deleteMany({ where: discipline });
    await db.curriculumPlan.deleteMany({ where: { program: { faculty: { name: entry.faculty } } } });
    await db.academicProgram.deleteMany({ where: { faculty: { name: entry.faculty } } });
    await db.academicFaculty.deleteMany({ where: { name: entry.faculty } });
    await db.$disconnect();
  }
});
