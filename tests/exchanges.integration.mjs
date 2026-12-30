import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

test('MySQL propune un ciclu cu trei materiale, serializează acordurile și eliberează după refuz sau expirare', async () => {
  const { loadConfig } = await import('../apps/api/dist/config.js');
  const { createPrisma } = await import('../apps/api/dist/database.js');
  const { Exchanges } = await import('../apps/api/dist/exchanges.js');
  const { Ratings } = await import('../apps/api/dist/ratings.js');
  const { Reservations } = await import('../apps/api/dist/reservations.js');
  const config = loadConfig();
  assert.ok(['127.0.0.1', 'localhost'].includes(config.databaseUrl.hostname));
  assert.equal(config.mail?.type, 'mailpit');
  const db = createPrisma(config.databaseUrl);
  const exchanges = new Exchanges({ client: db });
  const ratings = new Ratings({ client: db });
  const reservations = new Reservations({ client: db });
  const prefix = randomUUID();
  const users = [];
  const materials = [];
  const wishes = [];
  const proposed = async actor => (await exchanges.list(actor)).items;
  const hasStatus = status => error => error.getStatus?.() === status;
  const ids = {};
  try {
    for (let index = 0; index < 4; index++) {
      const account = await db.account.create({ data: { email: `${prefix}-${index}@exemplu.test`, verifiedAt: new Date(), passwordHash: 'syntetic-fara-autentificare' } });
      users.push(account);
    }
    ids.faculty = await db.academicFaculty.create({ data: { name: prefix } });
    ids.program = await db.academicProgram.create({ data: { facultyId: ids.faculty.id, name: 'Program sintetic', code: 'TEST-X', studyForm: 'IF', duration: 4 } });
    ids.plan = await db.curriculumPlan.create({ data: { programId: ids.program.id, cohort: 2026, academicYear: '2026-2027', version: 'Test' } });
    ids.discipline = await db.discipline.create({ data: { key: prefix, name: 'Disciplină sintetică' } });
    ids.entry = await db.curriculumEntry.create({ data: { planId: ids.plan.id, disciplineId: ids.discipline.id, code: 'X.01', year: 1, semester: 1, source: 'https://exemplu.test/', consultedAt: new Date() } });

    for (let index = 0; index < 3; index++) {
      materials.push(await db.listing.create({ data: { entryId: ids.entry.id, ownerId: users[index].id,
        title: 'Material ' + index, author: '', edition: '', description: 'Exemplu sintetic', kind: 'EXCHANGE', condition: 'GOOD' } }));
      wishes.push(await db.wishlistItem.create({ data: { entryId: ids.entry.id, ownerId: users[(index + 1) % 3].id, keyword: 'material ' + index } }));
    }

    await exchanges.tick();
    const [proposal] = await proposed(users[0]);
    assert.equal(proposal.participants, 3);
    assert.equal(proposal.give, 'Material 0');
    assert.equal(proposal.receive, 'Material 2');
    assert.equal(proposal.materials[proposal.current], proposal.give);
    assert.equal(proposal.materials[(proposal.current + 2) % 3], proposal.receive);
    assert.equal((await exchanges.list(users[0])).totalPending, 1);
    assert.deepEqual(await proposed(users[3]), []);
    await assert.rejects(exchanges.transition(users[3], proposal.id, 'accept'), hasStatus(404));
    await assert.rejects(reservations.create(materials[0].id, users[3]), hasStatus(409));

    await exchanges.transition(users[1], proposal.id, 'read');
    const refused = await exchanges.transition(users[0], proposal.id, 'refuse');
    assert.equal(refused.status, 'REFUSED');
    assert.equal((await proposed(users[1]))[0].unread, true);
    const released = await reservations.create(materials[0].id, users[3]);
    await reservations.transition(released.id, 'cancel', users[3]);

    // Materialul înlocuit schimbă semnătura ciclului, deci cere acorduri noi.
    await db.listing.update({ where: { id: materials[0].id }, data: { status: 'WITHDRAWN' } });
    for (let count = 0; count < 4; count++) {
      const replacement = await db.listing.create({ data: { entryId: ids.entry.id, ownerId: users[0].id, title: 'Material 0 - alternativ', author: '', edition: '', description: 'Exemplu sintetic', kind: 'EXCHANGE', condition: 'GOOD' } });
      materials.push(replacement);
      await exchanges.tick();
      const next = (await proposed(users[0])).find(item => item.status === 'PENDING');
      assert.ok(next);
      assert.equal(next.confirmed, 0);
      if (count === 0) {
        await exchanges.transition(users[0], next.id, 'read');
        await db.exchangeProposal.update({ where: { id: next.id }, data: { expiresAt: new Date(0) } });
        await assert.rejects(exchanges.transition(users[0], next.id, 'accept'), hasStatus(409));
        await exchanges.tick();
        assert.equal((await db.exchangeProposal.findUniqueOrThrow({ where: { id: next.id } })).status, 'EXPIRED');
        assert.equal((await proposed(users[0])).find(item => item.id === next.id).unread, true);
        await db.listing.update({ where: { id: replacement.id }, data: { status: 'WITHDRAWN' } });
      } else if (count === 1 || count === 2) {
        for (const user of users.slice(0, 3)) await exchanges.transition(user, next.id, 'accept');
        const vote = await exchanges.transition(users[0], next.id, 'cancel');
        assert.equal(vote.status, 'ACCEPTED');
        assert.equal(vote.cancelVotes, 1);
        if (count === 1) {
          await exchanges.transition(users[1], next.id, 'cancel');
          const cancelled = await exchanges.transition(users[2], next.id, 'cancel');
          assert.equal(cancelled.status, 'CANCELLED');
          const release = await reservations.create(replacement.id, users[3]);
          await reservations.transition(release.id, 'cancel', users[3]);
        } else {
          await exchanges.transition(users[0], next.id, 'sent');
          await assert.rejects(exchanges.transition(users[1], next.id, 'cancel'), hasStatus(409));
          await exchanges.transition(users[1], next.id, 'dispute');
          await assert.rejects(exchanges.transition(users[1], next.id, 'received'), hasStatus(409));
          await assert.rejects(reservations.create(replacement.id, users[3]), hasStatus(409));
          await assert.rejects(exchanges.resolve(users[3], next.id, { deliveredIds: [], reason: 'Rezolvare sintetică' }), hasStatus(403));
          const administrator = await db.account.update({ where: { id: users[3].id }, data: { role: 'ADMINISTRATOR' } });
          await exchanges.resolve(administrator, next.id, { deliveredIds: [replacement.id], reason: 'Rezolvare sintetică' });
          assert.equal((await proposed(users[0])).find(item => item.id === next.id).status, 'RESOLVED');
          assert.equal((await db.listing.findUniqueOrThrow({ where: { id: replacement.id } })).status, 'DELIVERED');
          assert.equal(await db.administrativeAction.count({ where: { actor: administrator.id, action: 'SOLUTIONARE_SCHIMB' } }), 3);
          await db.account.update({ where: { id: administrator.id }, data: { role: 'STUDENT' } });
        }
        if (count === 1) await db.listing.update({ where: { id: replacement.id }, data: { status: 'WITHDRAWN' } });
      } else {
        const changed = await Promise.all(users.slice(0, 3).map(user => exchanges.transition(user, next.id, 'accept')));
        assert.equal(changed.filter(item => item.status === 'ACCEPTED').length, 1);
        assert.deepEqual(await ratings.exchangeStatus(next.id, users[0]), { items: [] });
        await assert.rejects(ratings.exchangeCreate(next.id, '1', { score: 5 }, users[0]), hasStatus(409));
        for (const user of users.slice(0, 3)) {
          await exchanges.transition(user, next.id, 'sent');
          await exchanges.transition(user, next.id, 'received');
        }
        assert.equal((await db.exchangeProposal.findUniqueOrThrow({ where: { id: next.id } })).status, 'DELIVERED');
        const options = (await ratings.exchangeStatus(next.id, users[0])).items;
        assert.equal(options.length, 2);
        const position = String(options[0].position);
        await assert.rejects(ratings.exchangeCreate(next.id, position, { score: 5 }, users[3]), hasStatus(404));
        const votes = await Promise.allSettled([1, 2].map(() => ratings.exchangeCreate(next.id, position, { score: 5 }, users[0])));
        assert.equal(votes.filter(vote => vote.status === 'fulfilled').length, 1);
        assert.equal(votes.find(vote => vote.status === 'rejected').reason.getStatus(), 409);
        assert.equal((await ratings.exchangeStatus(next.id, users[0])).items[0].givenScore, 5);
      }
    }
  } finally {
    const accountIds = users.map(item => item.id);
    const listingIds = materials.map(item => item.id);
    const proposals = await db.exchangeLeg.findMany({ where: { ownerId: { in: accountIds } }, select: { proposalId: true } });
    const proposalIds = [...new Set(proposals.map(item => item.proposalId))];
    await db.administrativeAction.deleteMany({ where: { listingId: { in: listingIds } } });
    await db.rating.deleteMany({ where: { evaluatorId: { in: accountIds } } });
    await db.exchangeLeg.deleteMany({ where: { proposalId: { in: proposalIds } } });
    await db.exchangeProposal.deleteMany({ where: { id: { in: proposalIds } } });
    await db.reservation.deleteMany({ where: { listingId: { in: listingIds } } });
    await db.matchNotification.deleteMany({ where: { listingId: { in: listingIds } } });
    await db.wishlistItem.deleteMany({ where: { id: { in: wishes.map(item => item.id) } } });
    await db.listing.deleteMany({ where: { id: { in: listingIds } } });
    if (ids.entry) await db.curriculumEntry.delete({ where: { id: ids.entry.id } });
    if (ids.discipline) await db.discipline.delete({ where: { id: ids.discipline.id } });
    if (ids.plan) await db.curriculumPlan.delete({ where: { id: ids.plan.id } });
    if (ids.program) await db.academicProgram.delete({ where: { id: ids.program.id } });
    if (ids.faculty) await db.academicFaculty.delete({ where: { id: ids.faculty.id } });
    await db.account.deleteMany({ where: { id: { in: accountIds } } });
    await db.$disconnect();
  }
});
