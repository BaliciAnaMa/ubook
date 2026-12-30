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
  for (const route of ['/inregistrare', '/confirma-adresa', '/autentificare', '/cont', '/administrare/utilizatori', '/materiale/publica', '/mesaje/648a919f-51ee-4dbd-b9cd-d9a0a078e777']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/);
  }
  for (const route of ['/ruta-necunoscuta', '/administrare/necunoscut', '/materiale/fara/ruta', '/mesaje/fara/ruta']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 404, route);
    assert.match(response.headers.get('x-robots-tag') ?? '', /noindex/);
  }
  assert.equal((await fetch(base + '/assets/inexistent.js', { headers: { Accept: 'text/html' } })).status, 404);
});
