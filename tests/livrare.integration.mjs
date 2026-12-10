import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.TEST_BUILD_URL ?? 'http://localhost:4173';

test('Pagina publică are titlu și conținut HTML fără executarea JavaScript', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-robots-tag'), null);
  const html = await response.text();
  assert.match(html, /<title>UBook – Bursa de cărți și materiale între studenți<\/title>/);
  assert.match(html, /<h1[^>]*>[^<]*Cărțile circulă/);
});

test('Rutele private au noindex și rutele necunoscute răspund HTTP 404', async () => {
  for (const route of ['/inregistrare', '/confirma-adresa', '/autentificare', '/cont']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/);
  }
  assert.equal((await fetch(base + '/ruta-necunoscuta')).status, 404);
  assert.equal((await fetch(base + '/assets/inexistent.js', { headers: { Accept: 'text/html' } })).status, 404);
});
