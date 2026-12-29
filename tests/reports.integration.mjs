import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL: raportare contextuală, acces la o singură dovadă și audit la soluționarea concurentă', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { importCurriculum } = await import('../apps/api/dist/academic.js');
  const { Reports } = await import('../apps/api/dist/reports.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const reports = new Reports({ client: db });
  const key = randomUUID();
  const faculty = 'Facultate sintetică raportări ' + key;
  const viewers = ['owner', 'reporter', 'outsider', 'admin'].map(name => ({
    email: name + '-' + key + '@exemplu.test',
    role: name === 'admin' ? 'ADMINISTRATOR' : 'STUDENT',
  }));
  const [owner, reporter, outsider, admin] = viewers;
  const accounts = { email: { in: viewers.map(viewer => viewer.email) } };
  const code = { key: key.toUpperCase() };
  const fail = status => error => error.getStatus() === status;

  try {
    await importCurriculum(db, { preview: false, entries: [{
      faculty, program: 'Program sintetic', programCode: 'TEST', studyForm: 'IF', duration: 4, cohort: 2023,
      academicYear: '2026-2027', version: '1', disciplineKey: key, name: 'Disciplină sintetică pentru raportări',
      code: 'TEST.001', year: 4, semester: 1, credits: null, source: 'https://inginerie.ulbsibiu.ro/',
      consultedAt: '2026-12-27', bibliography: [],
    }] });
    const { id: entryId } = await db.curriculumEntry.findFirstOrThrow({ where: { discipline: code } });
    const [first, second, , adminAccount] = await Promise.all(viewers.map(viewer => db.account.create({
      data: { ...viewer, passwordHash: 'indisponibil pentru autentificare', verifiedAt: new Date() },
    })));
    const listingData = {
      ownerId: first.id, entryId, title: 'Grafuri', author: 'Autor sintetic', edition: '',
      description: 'Material sintetic pentru testarea raportărilor', condition: 'GOOD', kind: 'FREE',
    };
    const [{ id: listingId }, { id: wrongListingId }] = await Promise.all([
      db.listing.create({ data: listingData }),
      db.listing.create({ data: { ...listingData, title: 'Alt material sintetic' } }),
    ]);

    const reason = 'Descrierea nu corespunde materialului.';
    const payload = { listingId, target: 'OWNER', reason };
    await assert.rejects(() => reports.create(owner, payload), fail(404));
    await assert.rejects(() => reports.create(admin, payload), fail(403));
    await assert.rejects(() => reports.list(reporter, {}), fail(403));
    const duplicate = await Promise.all([reports.create(reporter, payload), reports.create(reporter, payload)]);
    assert.deepEqual(duplicate[0], duplicate[1]);
    await reports.create(reporter, { listingId, target: 'LISTING', reason });

    const conversation = await db.chatConversation.create({ data: { listingId, ownerId: first.id, studentId: second.id } });
    const messageData = { conversationId: conversation.id, senderId: first.id, recipientId: second.id };
    const [evidence, privateMessage] = await Promise.all([
      db.chatMessage.create({ data: { ...messageData, text: 'Doar acest mesaj este transmis.' } }),
      db.chatMessage.create({ data: { ...messageData, text: 'Mesaj privat din aceeași conversație.' } }),
    ]);
    const chat = { listingId, target: 'CHAT_PEER', reason, messageId: evidence.id, shareEvidence: true };
    await assert.rejects(() => reports.create(reporter, { ...chat, shareEvidence: false }), fail(400));
    await assert.rejects(() => reports.create(outsider, chat), fail(404));
    await assert.rejects(() => reports.create(owner, chat), fail(404));
    await assert.rejects(() => reports.create(reporter, { ...chat, listingId: wrongListingId }), fail(404));
    const created = await reports.create(reporter, chat);

    const results = (await reports.list(admin, { status: 'OPEN' })).items.filter(row => row.listing.id === listingId);
    assert.equal(results.length, 3);
    assert.equal(results.find(row => row.id === created.id).evidence.text, evidence.text);
    assert.equal(results.find(row => row.id === duplicate[0].id).evidence, null);
    for (const hidden of [reporter.email, owner.email, privateMessage.text, conversation.id, privateMessage.id, evidence.id]) {
      assert.ok(!JSON.stringify(results).includes(hidden), 'Raportările includ strict dovada selectată.');
    }
    const resolution = { status: 'RESOLVED', resolution: 'Sesizarea a fost verificată.' };
    await assert.rejects(() => reports.close(reporter, created.id, resolution), fail(403));
    const closed = await Promise.allSettled([reports.close(admin, created.id, resolution), reports.close(admin, created.id, resolution)]);
    assert.equal(closed.filter(result => result.status === 'fulfilled').length, 1);
    const rejected = closed.find(result => result.status === 'rejected');
    assert.equal(rejected.reason.getStatus(), 409);
    const audit = await db.administrativeAction.findMany({ where: { reportId: created.id } });
    assert.equal(audit.length, 1);
    assert.equal(audit[0].actor, adminAccount.id);
    assert.equal(audit[0].accountId, first.id);
    assert.equal(audit[0].reason, resolution.resolution);
  } finally {
    await db.administrativeAction.deleteMany({ where: { account: accounts } });
    await db.report.deleteMany({ where: { reporter: accounts } });
    await db.chatMessage.deleteMany({ where: { conversation: { listing: { owner: accounts } } } });
    await db.chatConversation.deleteMany({ where: { listing: { owner: accounts } } });
    await db.listing.deleteMany({ where: { owner: accounts } });
    await db.account.deleteMany({ where: accounts });
    await db.curriculumEntry.deleteMany({ where: { discipline: code } });
    await db.discipline.deleteMany({ where: code });
    await db.curriculumPlan.deleteMany({ where: { program: { faculty: { name: faculty } } } });
    await db.academicProgram.deleteMany({ where: { faculty: { name: faculty } } });
    await db.academicFaculty.deleteMany({ where: { name: faculty } });
    await db.$disconnect();
  }
});
