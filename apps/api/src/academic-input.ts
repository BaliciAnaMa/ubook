import { createHash } from "node:crypto";
import { InvalidInput } from "./security.js";

function object(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new InvalidInput("Date academice nevalide.");
  return input as Record<string, unknown>;
}

function text(input: unknown, max: number, label: string) {
  if (typeof input !== "string" || !input.trim() || input.trim().length > max || /[\u0000-\u001f]/.test(input)) {
    throw new InvalidInput(`Câmp nevalid: ${label}.`);
  }
  return input.trim().normalize("NFC");
}

function optionalText(input: unknown, max: number, label: string) {
  return input == null ? null : text(input, max, label);
}

function number(input: unknown, min: number, max: number, label: string) {
  if (typeof input !== "number" || !Number.isInteger(input) || input < min || input > max) {
    throw new InvalidInput(`Câmp nevalid: ${label}.`);
  }
  return input;
}

function source(input: unknown) {
  const value = text(input, 600, "sursă");
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password && !url.port &&
        (url.hostname === "ulbsibiu.ro" || url.hostname.endsWith(".ulbsibiu.ro"))) return url.href;
  } catch { /* Raportează aceeași eroare pentru toate sursele nevalide. */ }
  throw new InvalidInput("Sursa trebuie să fie o adresă HTTPS oficială ULBS.");
}

function consulted(input: unknown) {
  const value = text(input, 10, "data consultării");
  const date = new Date(value + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value || date.getTime() > Date.now()) {
    throw new InvalidInput("Data consultării nu este validă.");
  }
  return date;
}

function bibliography(input: unknown) {
  if (!Array.isArray(input) || input.length > 30) throw new InvalidInput("Bibliografia trebuie să conțină maximum 30 de referințe.");
  const results = input.map((raw: unknown) => {
    const row = object(raw);
    const fields = {
      title: text(row.title, 255, "titlu bibliografic"),
      author: optionalText(row.author, 200, "autor"),
      edition: optionalText(row.edition, 100, "ediție"),
      publicationYear: row.publicationYear == null ? null : number(row.publicationYear, 1000, 2100, "anul publicației"),
      publisher: optionalText(row.publisher, 180, "editură"),
      category: optionalText(row.category, 80, "categorie bibliografică"),
      source: source(row.source),
    };
    return { ...fields, fingerprint: createHash("sha256").update(JSON.stringify(fields)).digest("hex") };
  });
  if (new Set(results.map(row => row.fingerprint)).size !== results.length) {
    throw new InvalidInput("Bibliografia conține referințe duplicate.");
  }
  return results;
}

function code(input: unknown, max: number, label: string) {
  const value = text(input, max, label).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(value)) throw new InvalidInput(`Câmp nevalid: ${label}.`);
  return value;
}

function entry(input: unknown) {
  const row = object(input);
  const cohort = number(row.cohort, 1990, 2100, "promoție");
  const duration = number(row.duration, 1, 12, "durata studiilor");
  const year = number(row.year, 1, duration, "anul de studiu");
  const academicYear = text(row.academicYear, 9, "anul universitar").replace("–", "-");
  if (academicYear !== `${cohort + year - 1}-${cohort + year}`) {
    throw new InvalidInput("Anul universitar trebuie să corespundă promoției și anului de studiu.");
  }
  return {
    faculty: text(row.faculty, 160, "facultate"),
    programCode: code(row.programCode, 24, "codul programului"),
    program: text(row.program, 160, "program"),
    studyForm: code(row.studyForm, 16, "forma de studiu"),
    duration, cohort, academicYear,
    version: text(row.version, 48, "versiunea planului"),
    disciplineKey: code(row.disciplineKey, 120, "identificatorul disciplinei"),
    name: text(row.name, 180, "disciplina"),
    code: code(row.code, 80, "codul disciplinei"),
    year, semester: number(row.semester, 1, 2, "semestru"),
    credits: row.credits == null ? null : number(row.credits, 0, 60, "credite"),
    source: source(row.source),
    consultedAt: consulted(row.consultedAt),
    bibliography: bibliography(row.bibliography),
  };
}

export type AcademicInput = ReturnType<typeof entry>;

export function parseAcademicImport(body: unknown) {
  const input = object(body);
  if (typeof input.preview !== "boolean" || !Array.isArray(input.entries) || !input.entries.length || input.entries.length > 250) {
    throw new InvalidInput("Importul cere între 1 și 250 de poziții și un indicator de previzualizare.");
  }
  const entries = input.entries.map(entry);
  const keys = entries.map(e => JSON.stringify([
    e.faculty.toLowerCase(), e.programCode, e.studyForm, e.cohort, e.academicYear, e.version.toLowerCase(), e.code, e.year, e.semester,
  ]));
  if (new Set(keys).size !== keys.length) throw new InvalidInput("Importul conține poziții duplicate.");
  return { entries, preview: input.preview };
}

export function academicFilters(query: Record<string, unknown>) {
  const int = (key: string, min: number, max: number, fallback?: number) => {
    const raw = query[key];
    if (raw === undefined || raw === "") return fallback;
    if (typeof raw !== "string" || !/^\d+$/.test(raw)) throw new InvalidInput(`Filtru nevalid: ${key}.`);
    return number(Number(raw), min, max, key);
  };
  const string = (key: string, limit: number) => query[key] === undefined || query[key] === "" ? undefined : text(query[key], limit, key);
  const programId = string("programId", 36);
  if (programId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(programId)) {
    throw new InvalidInput("Identificatorul programului nu este valid.");
  }
  return {
    q: string("q", 120), program: string("program", 24)?.toUpperCase(), programId,
    faculty: string("faculty", 160),
    year: int("year", 1, 12), semester: int("semester", 1, 2),
    page: int("page", 1, 10_000, 1) ?? 1,
  };
}
