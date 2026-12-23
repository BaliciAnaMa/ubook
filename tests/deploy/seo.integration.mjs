import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.TEST_BUILD_URL ?? 'http://localhost:5173';

test('Originea publică apare în metadatele paginii principale', async () => {
  const origine = process.env.TEST_PUBLIC_ORIGIN;
  assert.ok(origine, 'Configurează TEST_PUBLIC_ORIGIN.');
  const html = await (await fetch(base)).text();
  assert.ok(html.includes(`<link rel="canonical" href="${origine}/" />`));
  assert.ok(html.includes(`<meta property="og:url" content="${origine}/" />`));
  const privateHtml = await (await fetch(base + '/cont')).text();
  assert.ok(!privateHtml.includes('rel="canonical"'));
  assert.ok(!privateHtml.includes('property="og:url"'));
});
