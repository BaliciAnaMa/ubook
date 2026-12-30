import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const resource = (name) => new URL(name, import.meta.url);

test('Rutele listei de dorințe și notificărilor răspund din shell-ul privat React', () => {
  const caddy = readFileSync(resource('Caddyfile'), 'utf8');
  const paths = caddy.match(/^\s*@private path (.+)$/m)?.[1].split(' ');
  assert.ok(paths?.includes('/lista-de-dorinte'));
  assert.ok(paths?.includes('/notificari'));
  assert.match(caddy, /handle @private \{[\s\S]*?X-Robots-Tag noindex[\s\S]*?rewrite \* \/app\.html/);
});

test('Numai Caddy își publică porturile și volumele rămân pe EBS', () => {
  const compose = readFileSync(resource('compose.yaml'), 'utf8');
  assert.equal((compose.match(/^ {4}ports:/gm) ?? []).length, 1);
  assert.match(compose, /caddy:\n[\s\S]*?"80:80"[\s\S]*?"443:443"/);
  assert.match(compose, /\/srv\/ubook-data\/mysql/);
  assert.match(compose, /\/srv\/ubook-data\/caddy\/data/);
  assert.match(compose, /source: \/srv\/ubook-data\/imagini\s+target: \/app\/imagini\s+bind:\s+create_host_path: false/);
  assert.equal((compose.match(/create_host_path: false/g) ?? []).length, 4);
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

test('Candidatul care eșuează este oprit înaintea ramurii de recuperare', () => {
  const script = readFileSync(resource('lansare.sh'), 'utf8');
  assert.match(script, /if ! compose_pentru "\$candidat" up[^\n]+; then\s+compose_pentru "\$candidat" stop caddy api\s+if \[\[ ! -f "\$versiune_activa"/);
});

test('Capacitatea insuficientă refuză lansarea înaintea descărcării imaginilor', () => {
  const operations = resource('operatiuni.sh').pathname;
  const launch = readFileSync(resource('lansare.sh'), 'utf8');
  assert.ok(launch.indexOf('verifica_capacitatea') >= 0 && launch.indexOf('verifica_capacitatea') < launch.indexOf('pull mysql api caddy'));
  for (const [root, data, ram, status] of [[3145728, 1048576, 524288, 0], [3145727, 1048576, 524288, 1], [3145728, 1048575, 524288, 1], [3145728, 1048576, 524287, 1]]) {
    const result = spawnSync('bash', ['-c', 'source "$1"; valideaza_capacitatea "$2" "$3" "$4"', '_', operations, root, data, ram]);
    assert.equal(result.status, status);
  }
});

test('Backupul și restaurarea obțin același lock înaintea operațiunilor', () => {
  const backup = readFileSync(resource('backup.sh'), 'utf8');
  for (const action of ['creeaza', 'creeaza-pereche', 'restaureaza-test', 'roteste']) {
    const block = backup.split('  ' + action + ')')[1].split('    ;;')[0];
    assert.match(block, /verifica_datele\s+blocheaza_operatiuni/);
  }
  const launch = readFileSync(resource('lansare.sh'), 'utf8');
  assert.match(launch, /for cale in mysql caddy\/data caddy\/config backups imagini/);
  assert.match(launch, /backup\.sh" creeaza-pereche[\s\S]*run --rm --no-deps migrare/);
});

test('Pagina statică folosește domeniul oficial și redirecționează accesul prin IP', () => {
  const caddy = readFileSync(resource('../ec2/Caddyfile'), 'utf8');
  assert.match(caddy, /^ubook-app\.duckdns\.org \{\n\s+root \* \/srv/m);
  assert.match(caddy, /\{\$UBOOK_PUBLIC_IP\} \{\n\s+tls \{[\s\S]*?profile shortlived[\s\S]*?redir https:\/\/ubook-app\.duckdns\.org\{uri\} permanent/);
  assert.equal((caddy.match(/file_server/g) ?? []).length, 1);
});

test('Construirea imaginilor și verificarea lansării folosesc originea oficială comună', () => {
  const workflow = readFileSync(resource('../../.github/workflows/cd.yml'), 'utf8');
  const compose = readFileSync(resource('compose.yaml'), 'utf8');
  const caddy = readFileSync(resource('Caddyfile'), 'utf8');
  assert.match(workflow, /^env:\n\s+ORIGINE: https:\/\/ubook-app\.duckdns\.org$/m);
  assert.doesNotMatch(workflow, /ubook-studenti\.duckdns\.org/);
  assert.match(workflow, /--build-arg PUBLIC_ORIGIN="\$ORIGINE"/);
  assert.match(workflow, /TEST_BUILD_URL="\$ORIGINE" TEST_PUBLIC_ORIGIN="\$ORIGINE"/);
  assert.match(compose, /APP_ORIGIN: https:\/\/\$\{APP_HOST:/);
  assert.match(caddy, /^\{\$APP_HOST\} \{/m);
  assert.match(caddy, /redir https:\/\/\{\$APP_HOST\}\{uri\} permanent/);
});

test('Proba OIDC manuală este izolată de publicare și lansare', () => {
  const workflow = readFileSync(resource('../../.github/workflows/cd.yml'), 'utf8');
  assert.match(workflow, /^  workflow_dispatch:$/m);
  const extract = name => workflow.split(new RegExp('^  ' + name + ':\\n', 'm'))[1].split(/^  [\w-]+:\s*$/m)[0];
  for (const job of ['imagini', 'lansare']) {
    assert.match(extract(job), /github\.event_name == 'workflow_run'/);
  }
  const probe = extract('proba-oidc');
  assert.match(probe, /github\.event_name == 'workflow_dispatch'/);
  assert.match(probe, /github\.ref == 'refs\/heads\/main'/);
  assert.match(probe, /github\.repository == 'BaliciAnaMa\/ubook'/);
  assert.match(probe, /^    environment: productie$/m);
  assert.match(probe, /^      id-token: write$/m);
  assert.doesNotMatch(probe, /packages:\s*write|send-command|docker|checkout|lansare\.sh/);
  assert.match(probe, /aws sts get-caller-identity/);
  assert.match(probe, /aws freetier get-account-plan-state/);
});

test('Copia pereche exclude fișierele orfane și validează dimensiunile înainte de restaurare', async () => {
  const { mkdtemp, mkdir, writeFile, readFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { gzipSync } = await import('node:zlib');
  const dir = await mkdtemp(join(tmpdir(), 'ubook-pereche-'));
  const helper = resource('copie-pereche.py').pathname;
  const key = '10000000-1111-2222-3333-444444444444.webp';
  const data = Buffer.from('RIFF0000WEBP');
  try {
    const images = join(dir, 'imagini');
    const target = join(dir, 'restaurat');
    const index = join(dir, 'referinte.tsv');
    const database = join(dir, 'baza.sql.gz');
    await mkdir(images);
    await mkdir(target);
    await writeFile(join(images, key), data);
    await writeFile(join(images, 'orfan.webp'), data);
    await writeFile(index, key + '\t' + data.length + '\n');
    await writeFile(database, gzipSync('SELECT 1;\n'));
    const archive = spawnSync('python3', [helper, 'creeaza', index, database, images]);
    assert.equal(archive.status, 0, archive.stderr.toString());
    const extracted = spawnSync('python3', [helper, 'extrage', target], { input: archive.stdout });
    assert.equal(extracted.status, 0, extracted.stderr.toString());
    assert.deepEqual(await readFile(join(target, 'imagini', key)), data);
    await assert.rejects(readFile(join(target, 'imagini', 'orfan.webp')), { code: 'ENOENT' });
    assert.notEqual(spawnSync('python3', [helper, 'verifica'], { input: archive.stdout.subarray(0, 1200) }).status, 0);
    await writeFile(index, key + '\t1\n');
    assert.notEqual(spawnSync('python3', [helper, 'creeaza', index, database, images]).status, 0);
    await writeFile(index, '../../secret.webp\t1\n');
    assert.notEqual(spawnSync('python3', [helper, 'creeaza', index, database, images]).status, 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
