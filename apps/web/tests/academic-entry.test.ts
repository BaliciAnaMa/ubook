import assert from 'node:assert/strict';
import { test } from 'node:test';
import { academicEntry } from '../src/academic-entry.ts';

function fields(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const entry = {
  faculty: 'Facultate de test', program: 'Program de test', programCode: 'PRB',
  studyForm: 'IF', cohort: '2023', duration: '4', version: '2025', name: 'Disciplină de test',
  disciplineKey: 'PRB-01', code: 'PRB.01', year: '3', semester: '1', credits: '0',
  source: 'https://inginerie.ulbsibiu.ro/', consultedAt: '2025-09-01',
};

test('Introducerea manuală păstrează sursa și deduce anul universitar din promoție și anul de studiu', () => {
  const payload = academicEntry(fields(entry));
  assert.equal(payload.academicYear, '2025-2026');
  assert.equal(payload.source, entry.source);
  assert.equal(payload.credits, 0);
  assert.equal(payload.year, 3);
  assert.deepEqual(payload.bibliography, []);
});

test('O lucrare bibliografică cere o sursă proprie, iar absența creditelor rămâne distinctă de zero', () => {
  assert.throws(() => academicEntry(fields({ ...entry, referenceTitle: 'Lucrare de test' })), /Sursa și titlul/);
  const payload = academicEntry(fields({ ...entry, credits: '', referenceTitle: 'Lucrare de test',
    referenceSource: entry.source, referenceYear: '2021' }));
  assert.equal(payload.credits, null);
  assert.deepEqual(payload.bibliography, [{ title: 'Lucrare de test', author: null, edition: null,
    publicationYear: 2021, source: entry.source }]);
});
