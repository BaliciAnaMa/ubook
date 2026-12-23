import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const resource = (name) => new URL(name, import.meta.url);

test('Numai Caddy își publică porturile și volumele rămân pe EBS', () => {
  const compose = readFileSync(resource('compose.yaml'), 'utf8');
  assert.equal((compose.match(/^ {4}ports:/gm) ?? []).length, 1);
  assert.match(compose, /caddy:\n[\s\S]*?"80:80"[\s\S]*?"443:443"/);
  assert.match(compose, /\/srv\/ubook-data\/mysql/);
  assert.match(compose, /\/srv\/ubook-data\/caddy\/data/);
  assert.equal((compose.match(/create_host_path: false/g) ?? []).length, 3);
  assert.match(compose, /prisma|db:migrate/);
});

test('Lansarea refuză referințe mutabile sau imagini din alte depozite', () => {
  for (const input of ['latest', 'ghcr.io/alt/api:latest', 'sha256:123']) {
    const result = spawnSync('bash', [resource('lansare.sh').pathname, input, input], { encoding: 'utf8' });
    assert.equal(result.status, 64);
    assert.match(result.stderr, /digest/);
  }
});

test('Revenirea după o migrare cere confirmarea compatibilității versiunii', () => {
  const script = readFileSync(resource('lansare.sh'), 'utf8');
  assert.doesNotMatch(script, /UBOOK_SCHEMA_COMPATIBLE_ROLLBACK/);
  const result = spawnSync('bash', [resource('revenire.sh').pathname], { encoding: 'utf8' });
  assert.equal(result.status, 64);
  assert.match(result.stderr, /compatibilitatea schemei/);
});

test('Rotirea copiilor păstrează copia verificată, fișierele recente și fișierele străine', async () => {
  const { mkdtemp, writeFile, utimes, readdir, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'ubook-rotire-'));
  try {
    const old = 'ubook-20261201T000000Z-vechi.sql.gz.gpg';
    const keep = 'ubook-20261201T000000Z-verificat.sql.gz.gpg';
    const recent = 'ubook-20261223T000000Z-recent.sql.gz.gpg';
    for (const name of [old, keep, recent]) {
      for (const suffix of ['', '.sha256']) {
        const path = join(dir, name + suffix);
        await writeFile(path, 'sintetic');
        if (name !== recent) await utimes(path, new Date(0), new Date(0));
      }
    }
    await writeFile(join(dir, 'alt-proiect.txt'), 'sintetic');
    const result = spawnSync('bash', [resource('rotire.sh').pathname, dir, join(dir, keep)], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const names = await readdir(dir);
    assert.deepEqual(names.sort(), ['alt-proiect.txt', keep, keep + '.sha256', recent, recent + '.sha256'].sort());
  } finally { await rm(dir, { recursive: true, force: true }); }
});
