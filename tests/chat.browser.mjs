import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';

const url = process.env.APP_ORIGIN ?? 'http://localhost:5173';
const id = '648a919f-51ee-4dbd-b9cd-d9a0a078e777';
const listingId = '1a98f5a0-ac5f-4cfa-91ff-ae133a82361a';
const peer = { label: 'Titularul anunțului · 648A', initials: 'TA' };
const initial = 'Mai este disponibilă cartea?';
const incoming = 'Da. Ne putem întâlni în campus.';
const timestamp = '2026-12-29T12:30:00.000Z';

test('Chatul se actualizează automat și păstrează conversația utilizabilă pe mobil', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
    page.setDefaultTimeout(15000);
    let details = 0;
    let read = 0;
    let lastSearch = '';
    await page.route('**/api/auth/session', route => route.fulfill({ json: { email: 'test-chat@exemplu.test', role: 'STUDENT' } }));
    await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'proba-browser-chat' } }));
    await page.route('**/api/messages/conversations/unread', route => route.fulfill({ json: { unread: details > 1 && !read ? 1 : 0 } }));
    await page.route(/\/api\/messages\/conversations\?/, route => {
      lastSearch = new URL(route.request().url()).searchParams.get('q') ?? '';
      return route.fulfill({ json: {
        total: 1, page: 1, pageSize: 30, unread: details > 1 && !read ? 1 : 0,
        items: [{ id, listingId, title: 'Manual de fizică', peer, lastMessageAt: timestamp, unread: 0,
          lastMessage: { text: initial, own: true } }],
      } });
    });
    await page.route('**/api/messages/conversations/' + id + '/read', route => {
      const { messageIds } = route.request().postDataJSON();
      assert.deepEqual(messageIds, ['primit-1']);
      read++;
      return route.fulfill({ status: 204 });
    });
    await page.route('**/api/messages/conversations/' + id + '?*', route => {
      details++;
      const items = [{ id: 'trimis-1', own: true, text: initial, readAt: null, createdAt: timestamp }];
      if (details > 1) items.push({ id: 'primit-1', own: false, text: incoming, readAt: read ? timestamp : null, createdAt: timestamp });
      return route.fulfill({ json: { id, listingId, title: 'Manual de fizică', peer, items, total: items.length, page: 1, pageSize: 30 } });
    });
    await page.goto(url + '/mesaje');
    const inbox = page.getByRole('region', { name: 'Conversații', exact: true });
    await inbox.getByLabel('Caută conversații').fill('fizică');
    await inbox.getByRole('button', { name: 'Caută', exact: true }).click();
    await page.waitForURL(value => value.searchParams.get('q') === 'fizică');
    await inbox.getByRole('link', { name: /Manual de fizică/ }).click();
    await page.getByRole('log', { name: 'Mesajele conversației' }).getByText(initial).waitFor();
    assert.equal(lastSearch, 'fizică');
    const markedRead = page.waitForResponse(response => response.url().endsWith('/read') && response.status() === 204);
    await page.getByRole('log', { name: 'Mesajele conversației' }).getByText(incoming).waitFor();
    await markedRead;
    assert.equal(read, 1);
    assert.ok(await inbox.isVisible());
    assert.equal(await page.getByRole('button', { name: 'Verifică mesajele noi' }).count(), 0);
    await page.setViewportSize({ width: 375, height: 812 });
    assert.ok(!(await inbox.isVisible()));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('button', { name: /Activează tema întunecată/ }).click();
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.getByRole('link', { name: 'Înapoi la conversații' }).click();
    await page.waitForURL(value => value.pathname === '/mesaje' && value.searchParams.get('q') === 'fizică');
    await inbox.waitFor({ state: 'visible' });
    assert.ok(await inbox.isVisible());
  } finally {
    await browser.close();
  }
});
