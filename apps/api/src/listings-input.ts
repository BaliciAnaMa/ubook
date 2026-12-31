import { InvalidInput } from "./security.js";

const kinds = ["SALE", "EXCHANGE", "FREE"] as const;
const categories = ["BOOK", "COURSE", "LAB", "OTHER"] as const;
const conditions = ["NEW", "GOOD", "USED"] as const;
const statuses = ["ACTIVE", "WITHDRAWN", "HIDDEN", "DELIVERED"] as const;
const sorts = ["newest", "price-asc", "price-desc"] as const;
const listingFields = ["entryId", "title", "author", "edition", "description", "condition", "kind", "priceCents"] as const;

function invalid(message = "Datele anunțului sunt nevalide."): never {
  throw new InvalidInput(message);
}

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function choice<const T extends string>(value: unknown, options: readonly T[]): T {
  const match = options.find(option => option === value);
  if (!match) invalid("Alege o opțiune validă.");
  return match;
}

function text(value: unknown, max: number, allowEmpty = false): string {
  if (typeof value !== "string" || value.length > max) invalid();
  const trimmed = value.trim();
  if (!allowEmpty && !trimmed) invalid("Completează câmpurile obligatorii ale anunțului.");
  return trimmed;
}

export function listingId(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)) {
    invalid("Identificatorul nu este valid.");
  }
  return value;
}

export function listingInput(body: unknown) {
  const values = object(body);
  if (listingFields.some(key => !Object.hasOwn(values, key)) ||
    Object.keys(values).some(key => key !== "category" && !listingFields.some(field => field === key))) invalid();
  const kind = choice(values.kind, kinds);
  const priceCents = values.priceCents;
  if (kind === "SALE") {
    if (typeof priceCents !== "number" || !Number.isSafeInteger(priceCents) || priceCents < 1 || priceCents > 100_000_000) {
      invalid("Introdu un preț pozitiv, cu cel mult două zecimale.");
    }
  } else if (priceCents !== null) {
    invalid("Ofertele de schimb și cele gratuite nu au preț.");
  }
  return {
    entryId: listingId(values.entryId),
    title: text(values.title, 160),
    author: text(values.author, 140, true),
    edition: text(values.edition, 100, true),
    description: text(values.description, 3000),
    category: values.category === undefined ? undefined : choice(values.category, categories),
    condition: choice(values.condition, conditions),
    kind,
    priceCents: priceCents as number | null,
  };
}

function integer(value: unknown, max: number): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^[1-9]\d{0,4}$/.test(value) || Number(value) > max) {
    invalid("Parametrii de filtrare sau pagina nu sunt valizi.");
  }
  return Number(value);
}

function filterPrice(value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value) || Number(value) > 100_000_000) {
    invalid("Intervalul de preț este nevalid.");
  }
  return Number(value);
}

export function listingQuery(query: Record<string, unknown>, includeStatus: boolean) {
  const { page, q, entryId, programId, programCode, year, semester, kind, condition, status, sort, category } = query;
  const minPrice = filterPrice(query.minPrice);
  const maxPrice = filterPrice(query.maxPrice);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) invalid("Prețul minim trebuie să fie cel mult egal cu cel maxim.");
  if (!includeStatus && status !== undefined) invalid("Filtrul de stare nu este disponibil în catalog.");
  return {
    minPrice, maxPrice,
    category: category === undefined ? undefined : choice(category, categories),
    page: integer(page, 10_000) ?? 1,
    q: q === undefined ? undefined : text(q, 120, true),
    entryId: entryId === undefined ? undefined : listingId(entryId),
    programId: programId === undefined ? undefined : listingId(programId),
    programCode: programCode === undefined ? undefined : text(programCode, 24),
    faculty: query.faculty === undefined ? undefined : text(query.faculty, 160),
    year: integer(year, 20),
    semester: integer(semester, 4),
    kind: kind === undefined ? undefined : choice(kind, kinds),
    condition: condition === undefined ? undefined : choice(condition, conditions),
    status: status === undefined ? undefined : choice(status, statuses),
    sort: sort === undefined ? "newest" as const : choice(sort, sorts),
  };
}

export function moderationInput(body: unknown) {
  const values = object(body);
  if (Object.keys(values).length !== 2) invalid();
  return { status: choice(values.status, ["ACTIVE", "HIDDEN"]), reason: text(values.reason, 255) };
}
