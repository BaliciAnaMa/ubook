import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAcademicImport, academicFilters } from "../src/academic-input.js";

const fixture = {
  faculty: "Facultatea de Inginerie", programCode: "ISM", program: "Ingineria sistemelor multimedia", studyForm: "IF",
  duration: 4, cohort: 2023, academicYear: "2026–2027", version: "1", disciplineKey: "ism.algoritmi", name: "Exemplu de test",
  code: "TEST.001", year: 4, semester: 1, credits: null, source: "https://inginerie.ulbsibiu.ro/plan/#page=1",
  consultedAt: "2026-12-27", bibliography: [],
};

test("Importul normalizează contextul și păstrează absența creditelor și bibliografiei", () => {
  const [entry] = parseAcademicImport({ entries: [fixture], preview: true }).entries;
  assert.equal(entry.academicYear, "2026-2027");
  assert.equal(entry.credits, null);
  assert.deepEqual(entry.bibliography, []);
});

test("Importul refuză promoția necorelată, surse externe și duplicate în același lot", () => {
  assert.throws(() => parseAcademicImport({ entries: [{ ...fixture, year: 1 }], preview: false }), /promoț/i);
  assert.throws(() => parseAcademicImport({ entries: [{ ...fixture, source: "https://ulbsibiu.ro.exemplu.test/plan" }], preview: false }), /ULBS/);
  assert.throws(() => parseAcademicImport({ entries: [fixture, fixture], preview: false }), /duplicate/);
});

test("Căutarea acceptă doar filtre și pagini valide", () => {
  assert.equal(academicFilters({ program: "ism", year: "4", page: "2" }).program, "ISM");
  assert.throws(() => academicFilters({ semester: "3" }));
  assert.throws(() => academicFilters({ page: ["1", "2"] }));
});
