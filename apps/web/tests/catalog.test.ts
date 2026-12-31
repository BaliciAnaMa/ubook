import assert from 'node:assert/strict';
import test from 'node:test';
import { academicYears, catalogPath, changeAcademicScope, listingPrice } from '../src/catalog-api.ts';

test('Anii disponibili urmează durata programului și facultatea selectată', () => {
  const programs = [
    { id: 'licenta', faculty: 'Inginerie', duration: 4 },
    { id: 'master', faculty: 'Inginerie', duration: 2 },
    { id: 'medicina', faculty: 'Medicină', duration: 6 },
  ];
  assert.deepEqual(academicYears(programs, 'Inginerie', 'master'), [1, 2]);
  assert.deepEqual(academicYears(programs, 'Inginerie', ''), [1, 2, 3, 4]);
  assert.deepEqual(academicYears(programs, 'Inginerie', 'medicina'), []);
  assert.deepEqual(academicYears([], '', ''), []);
});

test('Schimbarea contextului șterge doar selecțiile care depind de acel nivel', () => {
  const scope = { faculty: 'Inginerie', programId: 'licenta', year: '3', semester: '1', entryId: 'disciplina' };
  assert.deepEqual(changeAcademicScope(scope, 'faculty', 'Medicină'), {
    faculty: 'Medicină', programId: '', year: '', semester: '', entryId: '',
  });
  assert.deepEqual(changeAcademicScope(scope, 'programId', 'master'), {
    ...scope, programId: 'master', year: '', semester: '', entryId: '',
  });
  assert.deepEqual(changeAcademicScope(scope, 'semester', '2'), { ...scope, semester: '2', entryId: '' });
});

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
