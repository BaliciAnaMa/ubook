import { LibraryBig } from 'lucide-react';
import { AcademicFields } from './academic-filters';
import { WishEditor } from './wishlist';
import { academicEntry } from './academic-entry';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { catalogPath, type AcademicScope, catalogReturn, type Discipline, type DisciplineDetail, type DisciplinePage } from './catalog-api';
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
  async function inspectManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEntries(undefined);
    setResult(undefined);
    setError('');
    try {
      const contents = [academicEntry(new FormData(event.currentTarget))];
      setEntries(contents);
      await send(true, contents);
    } catch (issue) {
      setError(errorMessage(issue));
    }
  }
  function resetPreview() {
    setEntries(undefined);
    setResult(undefined);
    setError('');
  }
  return <section className="card stack">
    <h2>Date academice din surse oficiale</h2>
    <form className="stack" onSubmit={inspect} onChange={resetPreview}>
      <label className="field">Poziții din plan, fișier JSON<input type="file" name="import" accept=".json,application/json" disabled={busy} required /></label>
      <div><button type="submit" disabled={busy}>Verifică importul</button></div>
    </form>
    <details>
      <summary>Introdu manual o disciplină</summary>
      <form onSubmit={inspectManual} onChange={resetPreview}>
        <fieldset className="stack" disabled={busy}>
          <p>Transcrie datele din documentul oficial ULBS. Pentru corectarea unei poziții existente, folosește o versiune distinctă a planului.</p>
          <div className="field-row">
            <label className="field">Facultate<input name="faculty" required maxLength={160} /></label>
            <label className="field">Program<input name="program" required maxLength={160} /></label>
          </div>
          <div className="field-row">
            <label className="field">Codul programului<input name="programCode" required maxLength={24} /></label>
            <label className="field">Forma de învățământ<input name="studyForm" required maxLength={16} placeholder="De exemplu, IF" /></label>
            <label className="field">Durata studiilor, în ani<input name="duration" type="number" required min={1} max={12} /></label>
          </div>
          <div className="field-row">
            <label className="field">Anul admiterii promoției<input name="cohort" type="number" required min={1990} max={2100} /></label>
            <label className="field">Versiunea planului<input name="version" required maxLength={48} /></label>
          </div>
          <div className="field-row">
            <label className="field">Denumirea disciplinei<input name="name" required maxLength={180} /></label>
            <label className="field">Identificatorul stabil al disciplinei<input name="disciplineKey" required maxLength={120} /></label>
            <label className="field">Codul din plan<input name="code" required maxLength={80} /></label>
          </div>
          <div className="field-row">
            <label className="field">Anul de studiu<input name="year" type="number" required min={1} max={12} /></label>
            <label className="field">Semestrul<select name="semester"><option value="1">Semestrul 1</option><option value="2">Semestrul 2</option></select></label>
            <label className="field">Credite (opțional)<input name="credits" type="number" min={0} max={60} /></label>
          </div>
          <div className="field-row">
            <label className="field">Adresa documentului oficial ULBS<input name="source" type="url" maxLength={600} required /></label>
            <label className="field">Data consultării<input name="consultedAt" type="date" required /></label>
          </div>
          <fieldset className="stack">
            <legend>Referință bibliografică (opțional)</legend>
            <div className="field-row">
              <label className="field">Titlul lucrării<input name="referenceTitle" maxLength={255} /></label>
              <label className="field">Autor<input name="referenceAuthor" maxLength={200} /></label>
            </div>
            <div className="field-row">
              <label className="field">Ediție<input name="referenceEdition" maxLength={100} /></label>
              <label className="field">Anul publicației<input name="referenceYear" type="number" min={1000} max={2100} /></label>
            </div>
            <label className="field">Adresa sursei oficiale ULBS pentru referință<input name="referenceSource" type="url" maxLength={600} /></label>
          </fieldset>
          <div><button type="submit">Verifică disciplina</button></div>
        </fieldset>
      </form>
    </details>
    {error && <p className="notice error" role="alert">{error}</p>}
    {result && <>
      <p role="status">{result.preview ? 'Previzualizare' : 'Import aplicat'} · {result.created} poziții noi, {result.unchanged} identice, {result.conflicts.length} conflicte.</p>
      {result.conflicts.length > 0 && <ul>{result.conflicts.map((conflict, index) => <li key={index}>{conflict}</li>)}</ul>}
      {result.preview && !result.conflicts.length && entries && <div><button className="primary" disabled={busy} type="button" onClick={() => void send(false, entries)}>Salvează datele verificate</button></div>}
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
  const { pathname, search } = useLocation();
  const [query, setQuery] = useSearchParams();
  const [version, setVersion] = useState(0);
  const q = query.get('q') ?? '';
  const program = query.get('program') ?? '';
  const filters = { faculty: query.get('faculty') ?? '', programId: query.get('programId') ?? '',
    year: query.get('year') ?? '', semester: query.get('semester') ?? '', entryId: '' };
  const page = query.get('page') ?? '1';
  const result = useCatalog<DisciplinePage>(catalogPath(admin ? 'admin/disciplines' : 'disciplines', { q, program, ...filters, page }), version);
  const update = () => setVersion(v => v + 1);
  return <div className="stack">
    {admin && <AcademicImport onImport={update} />}
    <DisciplineFilters key={JSON.stringify([q, filters])} q={q} filters={filters} admin={admin} version={version} onSubmit={setQuery} />
    {result?.data ? <>
      {result.data.items.length ? (
        admin ? <div className="card admin-table-scroll" role="region" aria-label="Tabelul disciplinelor" tabIndex={0}>
          <table className="admin-table">
            <thead><tr><th scope="col">Disciplină</th><th scope="col">Plan</th><th scope="col">Stare</th><th scope="col">Acțiuni</th></tr></thead>
            <tbody>{result.data.items.map(item => <tr key={item.id}>
              <th scope="row">{item.active ? <Link to={'/discipline/' + item.id} state={{ returnTo: pathname + search }}>{item.name}</Link> : item.name}<div className="muted">{item.code}</div></th>
              <td>{academicLabel(item)}<div><a href={item.source}>Document oficial</a></div></td>
              <td>{item.active ? 'Activă' : 'Inactivă'}</td>
              <td><ManageDiscipline item={item} onChange={update} /></td>
            </tr>)}</tbody>
          </table>
        </div> : <div className="listing-grid">
          {result.data.items.map(item => <article key={item.id} className="card stack">
            <h2><Link to={'/discipline/' + item.id} state={{ returnTo: pathname + search }}>{item.name}</Link></h2>
            <p>{academicLabel(item)}</p>
            <p className="muted">{item.code}</p>
          </article>)}
        </div>
      ) : <section className="card catalog-empty stack">
        <LibraryBig aria-hidden="true" />
        <h2>{q || Object.values(filters).some(Boolean) ? 'Nu sunt discipline pentru această selecție' : 'Catalogul disciplinelor este încă gol'}</h2>
        <p className="muted">{q || Object.values(filters).some(Boolean) ? 'Încearcă alt nume sau resetează filtrele.' : 'Aici vor apărea disciplinele din planurile universitare verificate.'}</p>
        {(q || Object.values(filters).some(Boolean)) && <button type="button" onClick={() => setQuery({})}>Vezi toate disciplinele</button>}
      </section>}
      <Pagination result={result.data} change={next => setQuery({ q, program, ...filters, page: String(next) })} />
    </> : <CatalogState result={result} />}
  </div>;
}

function DisciplineFilters({ q, filters, admin, version, onSubmit }: {
  q: string; filters: AcademicScope; admin: boolean; version: number; onSubmit: (values: Record<string, string>) => void;
}) {
  const [scope, setScope] = useState(filters);
  return <form className="card stack catalog-filter-panel" onSubmit={event => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    onSubmit(Object.fromEntries([...values].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value)));
  }}>
    <label className="field">Caută o disciplină<input name="q" type="search" defaultValue={q} maxLength={120} placeholder="Numele sau codul disciplinei" /></label>
    <div className="catalog-filters academic-filter-fields"><AcademicFields scope={scope} onChange={setScope} admin={admin} version={version} /></div>
    <div className="actions"><button className="primary" type="submit">Caută</button>
      {(q || Object.values(scope).some(Boolean)) && <button type="reset" onClick={() => { setScope({ faculty: '', programId: '', year: '', semester: '', entryId: '' }); onSubmit({}); }}>Resetează filtrele</button>}
    </div>
  </form>;
}

export function DisciplinePageView({ canSaveWish = false }: { canSaveWish?: boolean }) {
  const { state } = useLocation();
  const { id } = useParams();
  const result = useCatalog<DisciplineDetail>('disciplines/' + encodeURIComponent(id ?? ''));
  const item = result?.data;
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to={catalogReturn(state, "/discipline")}>Înapoi la discipline</Link>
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
