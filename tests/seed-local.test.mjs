import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertSeedScope, seedId } from '../apps/api/scripts/seed-local.mjs';

const local = {
  databaseUrl: new URL('mysql://localhost/ubook_db'),
  appOrigin: 'http://localhost:4186',
  domains: new Set(['exemplu.test']),
  mail: { type: 'mailpit', host: '127.0.0.1' },
};

test('Seed-ul acceptă exclusiv dezvoltarea pe MySQL și Mailpit locale, cu domeniul sintetic', () => {
  assert.doesNotThrow(() => assertSeedScope(local, 'development'));
  for (const environment of ['production', 'test', undefined]) {
    assert.throws(() => assertSeedScope(local, environment), /NODE_ENV=development/);
  }
  for (const config of [
    { databaseUrl: new URL('mysql://mysql.example.org/ubook_db') },
    { databaseUrl: new URL('mysql://localhost/productie') },
    { appOrigin: 'https://ubook.example.org' },
    { domains: new Set(['exemplu.test', 'ulbsibiu.ro']) },
    { mail: { type: 'brevo' } },
    { mail: { type: 'mailpit', host: 'smtp.example.org' } },
  ]) {
    assert.throws(() => assertSeedScope({ ...local, ...config }, 'development'), /local|sintetic/);
  }
});

test('Identificatorii fixture-urilor sunt UUID stabile și disting domeniul fiecărui obiect', () => {
  const id = seedId('anunt/1');
  assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(seedId('anunt/1'), id);
  assert.notEqual(seedId('mesaj/1'), id);
});
