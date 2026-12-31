import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { tokenFor } from './mailpit.mjs';
import { test } from 'node:test';
import { chromium } from 'playwright';

const url = process.env.APP_ORIGIN ?? 'http://localhost:5173';

test('Navigarea publică și formularele sunt utilizabile la 320, 768 și 1280 px', async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light' });
      await page.goto(url);
      page.setDefaultTimeout(5000);
      await page.getByRole('heading', { name: /Cărțile circulă/ }).waitFor();
      await page.keyboard.press('Tab');
      assert.ok(await page.evaluate(() => document.activeElement?.matches(':focus-visible')));
      await page.getByRole('button', { name: /temă.*întunecat|activează.*întunecat/i }).first().click();
      for (const route of ['/', '/inregistrare', '/confirma-adresa', '/autentificare']) {
        await page.goto(url + route);
        assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} la ${width}px`);
      }
      await page.getByRole('button', { name: 'Autentifică-te', exact: true }).click();
      assert.equal(await page.getByLabel('Adresă de e-mail', { exact: true }).getAttribute('aria-invalid'), 'true');
      await page.getByLabel('Parolă', { exact: true }).fill('O parolă lungă pentru test');
      await page.getByRole('button', { name: /Afișează parola/ }).click();
      assert.equal(await page.getByLabel('Parolă', { exact: true }).getAttribute('type'), 'text');
      await page.goto(url + '/cont');
      await page.waitForURL(/autentificare/);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('Studentul se înscrie, confirmă adresa, se autentifică și se deconectează din browser', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(7500);
    const email = `${randomUUID()}@exemplu.test`;
    const password = 'O parolă lungă pentru test';
    async function fill() {
      await page.getByLabel('Adresă de e-mail', { exact: true }).fill(email);
      await page.getByLabel('Parolă', { exact: true }).fill(password);
    }
    await page.goto(url + '/inregistrare');
    await page.getByLabel('Adresă instituțională', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Trimite linkul de confirmare', exact: true }).click();
    await page.waitForURL(/confirma-adresa/);
    const token = await tokenFor(email);
    await page.goto(url + '/confirma-adresa#token=' + token);
    await page.getByRole('button', { name: 'Confirmă adresa', exact: true }).click();
    await page.getByRole('heading', { name: 'Alege parola', exact: true }).waitFor();
    await page.getByLabel('Parolă', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Creează contul', exact: true }).click();
    await page.getByRole('heading', { name: 'Contul tău este gata', exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await page.getByRole('link', { name: 'Mergi la autentificare' }).click();
    await fill();
    await page.getByRole('button', { name: 'Autentifică-te', exact: true }).click();
    await page.waitForURL(/\/cont$/);
    await page.goto(url + '/profil');
    await page.getByText(email, { exact: true }).waitFor();
    await page.reload();
    await page.getByText('Student', { exact: true }).waitFor();
    await page.locator('summary[aria-label="Contul meu"]').click();
    await page.getByRole('button', { name: 'Deconectare', exact: true }).click();
    await page.waitForURL(/autentificare/);
    await page.goto(url + '/cont');
    await page.waitForURL(/autentificare/);
  } finally {
    await browser.close();
  }
});

test('Un link expirat permite reluarea înscrierii chiar după curățarea datelor', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(url + '/confirma-adresa#token=' + 'a'.repeat(43));
    await page.getByRole('button', { name: 'Confirmă adresa', exact: true }).click();
    await page.getByRole('heading', { name: 'Linkul a expirat sau nu mai este valabil' }).waitFor();
    await page.getByRole('link', { name: 'Reia înregistrarea', exact: true }).click();
    await page.waitForURL(/\/inregistrare$/);
  } finally { await browser.close(); }
});

test('Zona Administrator este separată după rol și primește date numai de la API', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 800 }, colorScheme: 'dark' });
    let role = 'STUDENT';
    let requests = 0;
    await page.route('**/api/auth/session', route => route.fulfill({ json: { email: 'proba@exemplu.test', role } }));
    await page.route('**/api/admin/dashboard', route => {
      requests++;
      return route.fulfill({ json: { utilizatori: 17, activitate: [] } });
    });
    const response = await page.goto(url + '/administrare');
    assert.equal(response.status(), 200);
    assert.match(response.headers()['x-robots-tag'], /noindex/);
    await page.waitForURL('**/cont');
    assert.equal(requests, 0);
    role = 'ADMINISTRATOR';
    await page.goto(url + '/cont');
    await page.waitForURL('**/administrare');
    await page.getByRole('heading', { name: 'Panou de administrare', exact: true }).waitFor();
    await page.getByText('17', { exact: true }).waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
    await page.getByRole('button', { name: 'Activează tema întunecată' }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Activează tema luminoasă' }).waitFor();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await browser.close();
  }
});

test('Schimbarea contului în altă filă actualizează rolul și navigarea tabului Student', async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    let role = 'STUDENT';
    await context.route('**/api/auth/session', route => route.fulfill({ json: { email: 'proba@exemplu.test', role } }));
    await context.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'sintetic' } }));
    await context.route('**/api/auth/login', route => {
      role = 'ADMINISTRATOR';
      return route.fulfill({ json: { email: 'proba@exemplu.test', role } });
    });
    const student = await context.newPage();
    await student.goto(url + '/anunturile-mele');
    await student.getByRole('heading', { name: 'Anunțurile mele', exact: true }).waitFor();
    const administrator = await context.newPage();
    await administrator.route('**/api/auth/session', route => route.fulfill({ status: 401, json: {} }));
    await administrator.goto(url + '/autentificare');
    await administrator.getByLabel('Adresă de e-mail', { exact: true }).fill('proba@exemplu.test');
    await administrator.getByLabel('Parolă', { exact: true }).fill('O parolă lungă pentru test');
    await administrator.getByRole('button', { name: 'Autentifică-te', exact: true }).click();
    await administrator.waitForURL('**/administrare');
    await student.waitForURL('**/administrare');
  } finally { await browser.close(); }
});

test('Suspendarea din panou cere confirmare și actualizează starea în lista filtrată', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 850 } });
    const user = { id: 'dc5b3642-be08-45d7-ac43-466c0881e119', email: 'moderare@exemplu.test', role: 'STUDENT', status: 'active', self: false };
    let saved = 0;
    let filtered = '';
    await page.route('**/api/auth/session', route => route.fulfill({ json: { email: 'operator@exemplu.test', role: 'ADMINISTRATOR' } }));
    await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'test-csrf' } }));
    await page.route(/\/api\/admin\/users\?/, route => {
      const params = new URL(route.request().url()).searchParams;
      filtered = params.get('q') ?? '';
      return route.fulfill({ json: { items: [user], total: 1, page: 1, pageSize: 15 } });
    });
    await page.route('**/api/admin/users/' + user.id, async route => {
      assert.equal(route.request().method(), 'PATCH');
      assert.equal(route.request().headers()['x-csrf-token'], 'test-csrf');
      assert.deepEqual(route.request().postDataJSON(), { action: 'SUSPEND', reason: 'Motiv verificat' });
      saved += 1;
      user.status = 'suspended';
      await route.fulfill({ json: user });
    });
    await page.goto(url + '/administrare/utilizatori');
    await page.getByRole('heading', { name: 'Utilizatori' }).waitFor();
    await page.getByRole('searchbox', { name: 'Caută după e-mail' }).fill('moderare');
    await page.getByRole('button', { name: 'Aplică filtrele' }).click();
    await page.getByRole('cell', { name: 'Activ', exact: true }).waitFor();
    assert.equal(filtered, 'moderare');
    await page.getByRole('button', { name: 'Suspendă', exact: true }).click();
    const confirmation = page.getByRole('dialog', { name: 'Suspendare cont' });
    await confirmation.getByRole('button', { name: 'Renunță', exact: true }).click();
    assert.equal(saved, 0);
    await page.getByRole('button', { name: 'Suspendă', exact: true }).click();
    await confirmation.getByRole('textbox', { name: 'Motivul acțiunii' }).fill('Motiv verificat');
    await confirmation.getByRole('button', { name: 'Confirmă suspendarea', exact: true }).click();
    await page.getByRole('cell', { name: 'Suspendat', exact: true }).waitFor();
    assert.equal(saved, 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } finally {
    await browser.close();
  }
});

test('Catalogul Student restrânge anii și disciplinele după program la 320, 768 și 1280 px', async () => {
  const browser = await chromium.launch();
  const programs = [
    { id: '8d0b3d01-64bb-4eeb-aa10-62a1347ecd7d', code: 'A', name: 'Program de test A', faculty: 'Facultatea de test A', studyForm: 'IF', duration: 4 },
    { id: '3e0b3d01-64bb-4eeb-aa10-62a1347ecd7d', code: 'B', name: 'Program de test B', faculty: 'Facultatea de test B', studyForm: 'IF', duration: 2 },
  ];
  const entries = programs.map((program, index) => ({
    id: `4${program.id.slice(1)}`, name: 'Disciplină de test ' + program.code, year: index ? 1 : 4,
    semester: 1, academicYear: '2026-2027', programCode: program.code,
  }));
  try {
    for (const width of [320, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, colorScheme: 'dark' });
      page.setDefaultTimeout(7000);
      await page.route('**/api/auth/session', route => route.fulfill({ json: { email: 'proba@exemplu.test', role: 'STUDENT' } }));
      await page.route(/\/api\/listings(?:\?|$)/, route => route.fulfill({ json: { items: [], total: 0, page: 1 } }));
      await page.route(/\/api\/disciplines(?:\?|$)/, route => {
        const query = new URL(route.request().url()).searchParams;
        const items = entries.filter((entry, index) =>
          (!query.has('programId') || query.get('programId') === programs[index].id) &&
          (!query.has('faculty') || query.get('faculty') === programs[index].faculty) &&
          (!query.has('year') || query.get('year') === String(entry.year)));
        return route.fulfill({ json: { items, total: items.length, page: 1, pages: 1, academicPrograms: programs, faculties: programs.map(program => program.faculty), availableSemesters: [1] } });
      });
      await page.goto(url + '/materiale');
      await page.getByRole('heading', { name: 'Catalog de materiale', exact: true }).waitFor();
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
      await page.getByText('Filtre avansate', { exact: true }).click();
      const faculty = page.getByRole('combobox', { name: /^Facultate/ });
      const program = page.getByRole('combobox', { name: /^Program de studii/ });
      const year = page.getByRole('combobox', { name: /^An de studiu/ });
      const discipline = page.getByRole('combobox', { name: /^Disciplină/ });
      await faculty.locator('option[value="Facultatea de test A"]').waitFor({ state: 'attached' });
      await faculty.selectOption(programs[0].faculty);
      await program.selectOption(programs[0].id);
      await year.selectOption('4');
      await page.getByRole('combobox', { name: /^Semestru/ }).selectOption('1');
      await discipline.selectOption(entries[0].id);
      await faculty.selectOption(programs[1].faculty);
      await program.selectOption(programs[1].id);
      assert.equal(await year.inputValue(), '');
      assert.equal(await discipline.inputValue(), '');
      assert.deepEqual(await year.locator('option').evaluateAll(options => options.map(option => option.value)), ['', '1', '2']);
      await discipline.selectOption(entries[1].id);
      await page.getByRole('button', { name: 'Caută', exact: true }).click();
      await page.waitForURL(location => location.searchParams.get('entryId') === entries[1].id);
      assert.equal(new URL(page.url()).searchParams.get('programId'), programs[1].id);
      await page.getByRole('heading', { name: 'Niciun anunț nu corespunde filtrelor' }).waitFor();
      await page.getByRole('button', { name: 'Activează tema întunecată' }).click();
      assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + ' px');
      await page.close();
    }
  } finally { await browser.close(); }
});
