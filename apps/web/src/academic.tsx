import { WishEditor } from './wishlist';
import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { catalogPath, type Discipline, type DisciplineDetail, type DisciplinePage } from './catalog-api';
import { CatalogState, errorMessage, formatPrice, ListingCard, Pagination, useCatalog } from './catalog-ui';

function academicLabel(item: Discipline) {
  return item.program + ' · anul ' + item.year + ' · semestrul ' + item.semester + ' · ' + item.academicYear;
}

type Preview = { created: number; unchanged: number; conflicts: string[]; preview: boolean };
function AcademicImport({ onImport }: { onImport: () => void }) {
  const [entries, setEntries] = useState<unknown[]>();
  const [result, setResult] = useState<Preview>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(preview: boolean, data: unknown[]) {
    setBusy(true);
    setError('');
    try {
      setResult(await catalogRequest<Preview>('admin/disciplines/import', 'POST', { entries: data, preview }));
      if (!preview) {
        setEntries(undefined);
        onImport();
      }
    } catch (issue) {
      setResult(undefined);
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }
  async function inspect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEntries(undefined);
    setResult(undefined);
    setError('');
    const file = new FormData(event.currentTarget).get('import');
    if (!(file instanceof File) || !file.size || file.size > 1024 * 1024) {
      setError('Alege un fișier JSON de cel mult 1 MiB.');
      return;
    }
    try {
      const contents: unknown = JSON.parse(await file.text());
      if (!Array.isArray(contents)) throw new Error('Fișierul JSON trebuie să conțină o listă de poziții din plan.');
      setEntries(contents);
      await send(true, contents);
    } catch (issue) {
      setError(issue instanceof SyntaxError ? 'Fișierul nu conține JSON valid.' : errorMessage(issue));
    }
  }
  return <section className="card stack">
    <h2>Import din surse oficiale</h2>
    <form className="stack" onSubmit={inspect}>
      <label className="field">Poziții din plan, fișier JSON<input type="file" name="import" accept=".json,application/json" required /></label>
      <div><button type="submit" disabled={busy}>Verifică importul</button></div>
    </form>
    {error && <p className="notice error" role="alert">{error}</p>}
    {result && <>
      <p role="status">{result.preview ? 'Previzualizare' : 'Import aplicat'} · {result.created} poziții noi, {result.unchanged} identice, {result.conflicts.length} conflicte.</p>
      {result.conflicts.length > 0 && <ul>{result.conflicts.map((conflict, index) => <li key={index}>{conflict}</li>)}</ul>}
      {result.preview && !result.conflicts.length && entries && <div><button className="primary" disabled={busy} type="button" onClick={() => void send(false, entries)}>Aplică importul verificat</button></div>}
    </>}
  </section>;
}

function ManageDiscipline({ item, onChange }: { item: Discipline; onChange: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason')).trim();
    if (!reason) {
      setError('Introdu motivul modificării.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await catalogRequest('admin/disciplines/' + item.id, 'PATCH', { active: !item.active, reason });
      onChange();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }
  return <details>
    <summary>{item.active ? 'Dezactivează disciplina' : 'Reactivează disciplina'}</summary>
    <form onSubmit={change} className="stack">
      <label className="field">Motiv<input name="reason" required maxLength={255} /></label>
      {error && <p role="alert" className="error">{error}</p>}
      <div><button disabled={busy} type="submit">Confirmă modificarea</button></div>
    </form>
  </details>;
}

export function DisciplineList({ admin = false }: { admin?: boolean }) {
  const [query, setQuery] = useSearchParams();
  const [version, setVersion] = useState(0);
  const q = query.get('q') ?? '';
  const program = query.get('program') ?? '';
  const faculty = query.get('faculty') ?? '';
  const year = query.get('year') ?? '';
  const semester = query.get('semester') ?? '';
  const page = query.get('page') ?? '1';
  const result = useCatalog<DisciplinePage>(catalogPath(admin ? 'admin/disciplines' : 'disciplines', { q, program, faculty, year, semester, page }), version);
  const update = () => setVersion(v => v + 1);
  return <div className="stack">
    {admin && <AcademicImport onImport={update} />}
    <form key={[q, program, faculty, year, semester].join('|')} className="card catalog-filters" onSubmit={event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      setQuery(Object.fromEntries([...values].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value)));
    }}>
      <label className="field">Caută o disciplină<input name="q" type="search" defaultValue={q} maxLength={120} /></label>
      <label className="field">Facultate<select name="faculty" defaultValue={faculty}>
        <option value="">Toate facultățile</option>
        {faculty && !result?.data?.faculties?.includes(faculty) && <option value={faculty}>{faculty}</option>}
        {result?.data?.faculties?.map(name => <option key={name} value={name}>{name}</option>)}
      </select></label>
      <label className="field">Program<select name="program" defaultValue={program}>
        <option value="">Toate programele</option>
        {program && !result?.data?.programs.some(item => item.code === program) && <option value={program}>{program}</option>}
        {result?.data?.programs.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
      </select></label>
      <label className="field">An de studiu<input name="year" type="number" min={1} max={12} defaultValue={year} /></label>
      <label className="field">Semestru<select name="semester" defaultValue={semester}><option value="">Ambele semestre</option><option value="1">Semestrul 1</option><option value="2">Semestrul 2</option></select></label>
      <button className="primary" type="submit">Caută</button>
    </form>
    {result?.data ? <>
      {result.data.items.length ? <div className="listing-grid">
        {result.data.items.map(item => <article key={item.id} className="card stack">
          <h2>{item.active ? <Link to={'/discipline/' + item.id}>{item.name}</Link> : item.name}</h2>
          <p>{academicLabel(item)}</p>
          <p className="muted">{item.code}{!item.active && ' · Inactivă'}</p>
          {admin && <ManageDiscipline item={item} onChange={update} />}
        </article>)}
      </div> : <p className="card muted">Nu există discipline verificate pentru filtrele selectate.</p>}
      <Pagination result={result.data} change={next => setQuery({ q, program, faculty, year, semester, page: String(next) })} />
    </> : <CatalogState result={result} />}
  </div>;
}

export function DisciplinePageView({ canSaveWish = false }: { canSaveWish?: boolean }) {
  const { id } = useParams();
  const result = useCatalog<DisciplineDetail>('disciplines/' + encodeURIComponent(id ?? ''));
  const item = result?.data;
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to="/discipline">Înapoi la discipline</Link>
    {item ? <>
      <section className="editorial stack">
        <h1>{item.name}</h1><p>{academicLabel(item)}</p>
        <p>{item.faculty} · {item.code}{item.credits !== null && ' · ' + item.credits + ' credite'}</p>
        {item.source.startsWith('https://') && <a href={item.source}>Consultă sursa oficială</a>}
      </section>
      <section className="card stack">
        <h2>Bibliografie</h2>
        {item.bibliography.length ? <ul>{item.bibliography.map((entry, index) => <li key={index}>
          {[entry.author, entry.title, entry.edition, entry.publicationYear].filter(Boolean).join(' · ')}
          {entry.source.startsWith('https://') && <> · <a href={entry.source}>Sursă</a></>}
        </li>)}</ul> : <p className="muted">Bibliografia nu este disponibilă pentru această poziție din plan.</p>}
      </section>
      <section className="stack">
        <h2>Materiale asociate</h2>
        <p>{item.averagePriceCents === null ? 'Costul mediu va fi afișat când există vânzări active cu preț.' : 'Cost mediu al ofertelor de vânzare active: ' + formatPrice(item.averagePriceCents)}</p>
        {canSaveWish && <WishEditor entryId={item.id} />}
        {item.materialsTotal > 0 && <Link to={catalogPath('/materiale', { entryId: item.id })}>Vezi toate cele {item.materialsTotal} materiale</Link>}
        {item.materials.length ? <div className="listing-grid">{item.materials.map(material => <ListingCard key={material.id} item={material} />)}</div> : <p className="card muted">Nu sunt materiale disponibile pentru această disciplină.</p>}
      </section>
    </> : <CatalogState result={result} />}
  </main>;
}
