import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const head = html.split('</head>')[0];
const boot = head.match(/<script>([\s\S]*?)<\/script>/)?.[1];

test('Tema se aplică în head și pornește luminoasă fără o alegere salvată', () => {
  assert.ok(boot);
  for (const [saved, expected] of [[null, 'light'], ['dark', 'dark'], ['light', 'light'], ['invalid', 'light']]) {
    const dataset: Record<string, string> = {};
    runInNewContext(boot, {
      document: { documentElement: { dataset } },
      localStorage: { getItem: (key: string) => key === 'ubook-tema' ? saved : null },
      matchMedia: () => ({ matches: true }),
    });
    assert.equal(dataset.theme, expected);
  }
  const dataset: Record<string, string> = {};
  runInNewContext(boot, {
    document: { documentElement: { dataset } },
    localStorage: { getItem: () => { throw new Error('Acces blocat'); } },
  });
  assert.equal(dataset.theme, 'light');
});
