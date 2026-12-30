export type Offer = 'SALE' | 'EXCHANGE' | 'FREE';
export type Category = 'BOOK' | 'COURSE' | 'LAB' | 'OTHER';
export type Condition = 'NEW' | 'GOOD' | 'USED';
export type ListingStatus = 'ACTIVE' | 'WITHDRAWN' | 'HIDDEN' | 'DELIVERED';

export type Listing = {
  id: string;
  own?: boolean;
  reserved?: boolean;
  entryId: string;
  title: string;
  author: string;
  edition: string;
  description: string;
  kind: Offer;
  condition: Condition;
  category: Category;
  priceCents: number | null;
  status: ListingStatus;
  discipline: { id: string; name: string };
  images: { id: string; url: string; width: number; height: number }[];
};
export type ListingInput = Pick<Listing, 'entryId' | 'title' | 'author' | 'edition' | 'description' | 'kind' | 'condition' | 'category' | 'priceCents'>;
export type Discipline = {
  id: string;
  name: string;
  code: string;
  program: string;
  programCode: string;
  faculty: string;
  studyForm: string;
  cohort: string;
  academicYear: string;
  year: number;
  semester: number;
  credits: number | null;
  source: string;
  active: boolean;
};
export type DisciplineDetail = Discipline & {
  bibliography: { title: string; author?: string | null; edition?: string | null; publicationYear?: number | null; source: string }[];
  materials: Listing[];
  materialsTotal: number;
  averagePriceCents: number | null;
};
export type PageResult<T> = { items: T[]; total: number; page: number; pageSize?: number; pages?: number };
export type DisciplinePage = PageResult<Discipline> & { programs: { code: string; name: string }[]; faculties: string[] };

export function catalogPath(path: string, values: Record<string, string | number>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== '') query.set(key, String(value));
  }
  return query.size ? path + '?' + query.toString() : path;
}

export function listingPrice(kind: string, value: string) {
  const text = value.trim();
  if (kind !== 'SALE') {
    if (text) throw new Error('Prețul se completează doar pentru vânzare.');
    return null;
  }
  if (!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(text)) {
    throw new Error('Introdu un preț în lei, cu cel mult două zecimale.');
  }
  const [lei, bani = ''] = text.split(/[,.]/);
  const cents = Number(lei) * 100 + Number(bani.padEnd(2, '0'));
  if (cents > 100_000_000) throw new Error('Prețul maxim este 1.000.000 lei.');
  if (cents <= 0) throw new Error('Prețul de vânzare trebuie să fie mai mare decât zero.');
  return cents;
}

export function priceFilter(value: string) {
  if (!value) return '';
  if (!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(value)) throw new Error('Introdu o sumă în lei, cu cel mult două zecimale.');
  const [lei, bani = ''] = value.split(/[,.]/);
  const cents = Number(lei) * 100 + Number(bani.padEnd(2, '0'));
  if (cents > 100_000_000) throw new Error('Prețul maxim este 1.000.000 lei.');
  return String(cents);
}

export function catalogReturn(state: unknown, fallback: string) {
  const path = (state as { returnTo?: unknown } | null)?.returnTo;
  if (typeof path !== 'string' || !/^\/(?:materiale|anunturile-mele|discipline(?:\/[0-9a-f-]{36})?|cont|administrare\/(?:anunturi|discipline))(?:\?[^#]*)?$/i.test(path)) return fallback;
  return path;
}
