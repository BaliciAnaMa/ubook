import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogPath, listingPrice } from '../src/catalog-api.ts';

test('Căutarea păstrează spațiile și diacriticele și omite filtrele nealese', () => {
  const parsed = new URL(catalogPath('listings', { q: 'Știința materialelor', page: 2, type: '' }), 'http://localhost');
  assert.equal(parsed.pathname, '/listings');
  assert.equal(parsed.searchParams.get('q'), 'Știința materialelor');
  assert.equal(parsed.searchParams.get('page'), '2');
  assert.equal(parsed.searchParams.has('type'), false);
});

test('Prețul se transformă în bani fără aproximări și se validează numai pentru vânzare', () => {
  assert.equal(listingPrice('SALE', '14,50'), 1450);
  assert.equal(listingPrice('SALE', '140.5'), 14050);
  assert.equal(listingPrice('FREE', ''), null);
  assert.throws(() => listingPrice('SALE', ''));
  assert.throws(() => listingPrice('SALE', '0'));
  assert.throws(() => listingPrice('SALE', '1,005'));
  assert.throws(() => listingPrice('EXCHANGE', '2'));
  assert.throws(() => listingPrice('SALE', '1' + '0'.repeat(6) + ',01'));
});
