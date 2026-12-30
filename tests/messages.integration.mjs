import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL: chaturi private cu mesaje necitite și limită concurentă de trimitere', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Auth } = await import('../apps/api/dist/auth.js');
  const { createToken, hashToken } = await import('../apps/api/dist/security.js');
  const { Messages } = await import('../apps/api/dist/messages.js');
  const { importCurriculum } = await import('../apps/api/dist/academic.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const service = new Messages({ client: db });
  const marker = randomUUID();
  const faculty = 'Facultate sintetică mesaje ' + marker;
  const discipline = { key: marker.toUpperCase() };
  const viewers = ['cumparator', 'vanzator', 'tert'].map(role => ({ email: role + '-' + marker + '@exemplu.test', role: 'STUDENT' }));
  const [buyer, seller, outsider] = viewers;
  const accounts = { email: { in: viewers.map(viewer => viewer.email) } };
  try {
    await importCurriculum(db, { preview: false, entries: [{
      faculty, program: 'Program sintetic', programCode: 'TEST', studyForm: 'IF', duration: 4, cohort: 2023,
      academicYear: '2026-2027', version: '1', disciplineKey: marker, name: 'Disciplină sintetică pentru test',
      code: 'TEST.001', year: 4, semester: 1, credits: null, source: 'https://inginerie.ulbsibiu.ro/',
      consultedAt: '2026-12-29', bibliography: [],
    }] });
    const { id: entryId } = await db.curriculumEntry.findFirstOrThrow({ where: { discipline } });
    const [, sellerAccount] = await Promise.all(viewers.map(viewer => db.account.create({
      data: { email: viewer.email, verifiedAt: new Date(), passwordHash: 'indisponibil pentru autentificare' },
    })));
    const auth = new Auth({ client: db }, config);
    const token = createToken();
    const tokenHash = hashToken(token);
    const lastActivityAt = new Date(Date.now() - 60000);
    await db.session.create({ data: {
      tokenHash, accountId: sellerAccount.id, expiresAt: new Date(Date.now() + 60000), lastActivityAt,
    } });
    await auth.session(token, { trackActivity: false });
    assert.equal(Number((await db.session.findUniqueOrThrow({ where: { tokenHash } })).lastActivityAt), Number(lastActivityAt));
    await auth.session(token);
    assert.ok(Number((await db.session.findUniqueOrThrow({ where: { tokenHash } })).lastActivityAt) > Number(lastActivityAt));
    await db.session.update({ where: { tokenHash }, data: { lastActivityAt: new Date(Date.now() - 31 * 60000) } });
    await assert.rejects(() => auth.session(token, { trackActivity: false }), error => error.getStatus() === 401);
    const listing = await db.listing.create({ data: {
      ownerId: sellerAccount.id, entryId, title: 'Material sintetic', author: '', edition: '',
      description: 'Material sintetic pentru testarea mesajelor', condition: 'GOOD', kind: 'FREE',
    } });
    await assert.rejects(() => service.start(seller, { listingId: listing.id, text: 'Salut' }), error => error.getStatus() === 409);
    const starts = await Promise.all(['Mai ai materialul?', 'Bună!'].map(text => service.start(buyer, { listingId: listing.id, text })));
    const { conversationId } = starts[0];
    assert.equal(starts[1].conversationId, conversationId);
    const inbox = await service.list(seller, undefined);
    assert.equal(inbox.total, 1);
    assert.equal(inbox.unread, 2);
    assert.equal(inbox.items[0].unread, 2);
    assert.equal((await service.unread(seller)).unread, 2);
    assert.match(inbox.items[0].peer.label, /^Student interesat/);
    assert.ok(["Mai ai materialul?", "Bună!"].includes(inbox.items[0].lastMessage.text));
    assert.equal(inbox.items[0].lastMessage.own, false);
    assert.equal((await service.list(seller, undefined, "Material sintetic")).total, 1);
    assert.equal((await service.list(seller, undefined, "Text inexistent")).total, 0);
    assert.deepEqual((await service.list(outsider, undefined, "Material sintetic")).items, []);
    assert.ok(!JSON.stringify(inbox).includes(buyer.email));
    assert.ok(!JSON.stringify(inbox).includes(sellerAccount.id));
    const detail = await service.detail(seller, conversationId, undefined);
    assert.equal(detail.items.length, 2);
    assert.deepEqual(detail.peer, inbox.items[0].peer);
    assert.ok(detail.items.every(message => !message.own && !('senderId' in message) && !('recipientId' in message)));
    assert.equal((await service.list(outsider, undefined)).total, 0);
    const ids = detail.items.map(item => item.id);
    await assert.rejects(() => service.detail(outsider, conversationId, undefined), error => error.getStatus() === 404);
    await assert.rejects(() => service.detail({ ...seller, role: 'ADMINISTRATOR' }, conversationId, undefined), error => error.getStatus() === 403);
    await assert.rejects(() => service.send(outsider, conversationId, { text: 'Mesaj terț' }), error => error.getStatus() === 404);
    await assert.rejects(() => service.markRead(outsider, conversationId, { messageIds: ids }), error => error.getStatus() === 404);
    await service.markRead(buyer, conversationId, { messageIds: ids });
    assert.equal((await service.list(seller, undefined)).unread, 2);
    await service.markRead(seller, conversationId, { messageIds: ids });
    await service.markRead(seller, conversationId, { messageIds: ids });
    assert.equal((await service.list(seller, undefined)).unread, 0);
    const answer = await service.send(seller, conversationId, { text: 'Da, îl am.' });
    assert.equal(answer.own, true);
    assert.equal((await service.list(buyer, undefined)).unread, 1);
    const results = await Promise.allSettled(Array.from({ length: 11 }, (_, index) => service.send(buyer, conversationId, { text: 'Mesaj de limită ' + index })));
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 10);
    const denied = results.find(result => result.status === 'rejected');
    assert.equal(denied?.reason.getStatus(), 429);
    assert.equal((await service.list(seller, undefined)).unread, 10);
  } finally {
    await db.chatConversation.deleteMany({ where: { owner: accounts } });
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
