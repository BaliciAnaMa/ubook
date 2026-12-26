import assert from 'node:assert/strict';
import test from 'node:test';
import { ForbiddenException } from '@nestjs/common';
import { ApiController } from '../src/controller.js';

test('Panoul și jurnalul verifică rolul înainte de accesarea bazei', async () => {
  const auth = { verifyAdministrator: async (token: string) => {
    assert.equal(token, 'test-session');
    throw new ForbiddenException();
  }};
  const db = { get client() { throw new Error('Datele administrative nu trebuie accesate.'); } };
  const controller = new ApiController(auth as never, db as never, {} as never);
  const request = { headers: { cookie: 'ubook_session=test-session' }, query: {} } as never;

  await assert.rejects(() => controller.adminDashboard(request), ForbiddenException);
  await assert.rejects(() => controller.adminAudit(request), ForbiddenException);
});

test('Panoul returnează doar numărul de conturi și proiecția minimă a activității', async () => {
  const record = { id: 'id-test', action: 'ACORDARE_ROL_ADMINISTRATOR', createdAt: new Date('2026-01-01T10:00:00Z') };
  const auth = { verifyAdministrator: async () => ({ role: 'ADMINISTRATOR' }) };
  const db = { client: {
    account: { count: async () => 2 },
    administrativeAction: { findMany: async (options: object) => {
      assert.deepEqual(options, { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 5, select: { id: true, action: true, createdAt: true } });
      return [record];
    } }
  }};
  const controller = new ApiController(auth as never, db as never, {} as never);

  assert.deepEqual(await controller.adminDashboard({headers: {}} as never), {
    utilizatori: 2,
    activitate: [{id: 'id-test', actiune: 'ACORDARE_ROL_ADMINISTRATOR', data: '2026-01-01T10:00:00.000Z'}],
  });
});
