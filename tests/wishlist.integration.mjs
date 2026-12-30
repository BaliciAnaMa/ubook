import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL: potriviri private și deduplicate pentru același student cu preferințe suprapuse', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { WishlistService, matchWishlists } = await import('../apps/api/dist/wishlist.js');
  const { importCurriculum } = await import('../apps/api/dist/academic.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const service = new WishlistService({ client: db });
  const id = randomUUID();
  const faculty = 'Facultate sintetică potriviri ' + id;
  const discipline = { key: id.toUpperCase() };
  const student = email => ({ email, role: 'STUDENT' });
  const seeker = student('seeker-' + id + '@exemplu.test');
  const seller = student('seller-' + id + '@exemplu.test');
  const accounts = { email: { in: [seeker.email, seller.email] } };

  try {
    await importCurriculum(db, { preview: false, entries: [{
      faculty, program: 'Program sintetic', programCode: 'TEST', studyForm: 'IF', duration: 4, cohort: 2023,
      academicYear: '2026-2027', version: '1', disciplineKey: id, name: 'Disciplină sintetică pentru test',
      code: 'TEST.001', year: 4, semester: 1, credits: null, source: 'https://inginerie.ulbsibiu.ro/',
      consultedAt: '2026-12-27', bibliography: [],
    }] });
    const { id: entryId } = await db.curriculumEntry.findFirstOrThrow({ where: { discipline } });
    const [studentA, studentB] = await Promise.all([seeker, seller].map(account => db.account.create({
      data: { email: account.email, verifiedAt: new Date(), passwordHash: 'indisponibil pentru autentificare' },
    })));
    const [first, second] = await Promise.all([1, 2].map(() => service.create(seeker, { entryId, keyword: ' Grafuri ' })));
    assert.equal(first.id, second.id);
    await assert.rejects(() => service.remove(seller, first.id), error => error.getStatus() === 404);
    await assert.rejects(() => service.list({ ...seeker, role: 'ADMINISTRATOR' }), error => error.getStatus() === 403);
    const data = {
      ownerId: studentB.id, entryId, title: 'Introducere în grafuri', author: 'Exemplu', edition: '',
      description: 'Material sintetic pentru testarea potrivirilor', condition: 'GOOD', kind: 'FREE',
    };
    const [match] = await Promise.all([
      db.listing.create({ data }),
      db.listing.create({ data: { ...data, ownerId: studentA.id } }),
      db.listing.create({ data: { ...data, title: 'Programare' } }),
      db.listing.create({ data: { ...data, status: 'HIDDEN' } }),
    ]);
    const alternate = await service.create(seeker, { entryId, keyword: 'Introducere' });
    await Promise.all([matchWishlists(db), matchWishlists(db)]);
    await matchWishlists(db);
    const inbox = await service.notifications(seeker, '1');
    assert.equal(inbox.total, 1);
    assert.equal(inbox.unread, 1);
    assert.equal(inbox.items[0].listingId, match.id);
    assert.equal(inbox.items[0].title, data.title);
    assert.equal((await service.notifications(seller, undefined)).total, 0);
    await assert.rejects(() => service.markRead(seller, inbox.items[0].id), error => error.getStatus() === 404);
    await service.markRead(seeker, inbox.items[0].id);
    await service.markRead(seeker, inbox.items[0].id);
    assert.equal((await service.notifications(seeker, undefined)).unread, 0);
    await db.listing.update({ where: { id: match.id }, data: { status: 'WITHDRAWN' } });
    const hidden = (await service.notifications(seeker, undefined)).items[0];
    assert.equal(hidden.available, false);
    assert.equal(hidden.title, null);
    await service.remove(seeker, first.id);
    await service.remove(seeker, alternate.id);
    assert.equal((await service.notifications(seeker, undefined)).total, 1);
    await db.listing.update({ where: { id: match.id }, data: { status: 'ACTIVE' } });
    await service.create(seeker, { entryId, keyword: 'grafuri' });
    await matchWishlists(db);
    assert.equal((await service.notifications(seeker, undefined)).total, 1);
    assert.equal((await service.notifications(seeker, undefined)).unread, 0);
  } finally {
    await db.matchNotification.deleteMany({ where: { owner: accounts } });
    await db.wishlistItem.deleteMany({ where: { owner: accounts } });
    await db.listing.deleteMany({ where: { owner: accounts } });
    await db.account.deleteMany({ where: accounts });
    await db.curriculumEntry.deleteMany({ where: { discipline } });
    await db.discipline.deleteMany({ where: discipline });
    await db.curriculumPlan.deleteMany({ where: { program: { faculty: { name: faculty } } } });
    await db.academicProgram.deleteMany({ where: { faculty: { name: faculty } } });
    await db.academicFaculty.deleteMany({ where: { name: faculty } });
    await db.$disconnect();
  }
});
