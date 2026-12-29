import { ReportForm } from './reports';
import { StartConversation } from './messages';
import { ListingRating } from './ratings';
import { ReserveMaterial } from './reservations';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { catalogPath, listingPrice, type Condition, type DisciplinePage, type Listing, type ListingInput, type Offer, type PageResult } from './catalog-api';
import { CatalogState, conditionNames, errorMessage, formatPrice, ListingCard, offerNames, Pagination, statusNames, useCatalog } from './catalog-ui';

type View = 'public' | 'mine' | 'admin';

function Options({ labels }: { labels: Record<string, string> }) {
  return <>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</>;
}

function ListingActions({ item, view, refresh }: { item: Listing; view: View; refresh: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (view === 'admin' && !reason) {
      setError('Introdu motivul moderării.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (view === 'admin') {
        await catalogRequest('admin/listings/' + item.id, 'PATCH', { status: item.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE', reason });
      } else {
        await catalogRequest('listings/' + item.id, 'DELETE');
      }
      refresh();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }

  const canChange = view === 'admin' ? item.status !== 'WITHDRAWN' : item.status === 'ACTIVE';
  return <div className="stack">
    {view === 'mine' && item.status === 'ACTIVE' && <div><Link className="button" to={'/materiale/' + item.id + '/editare'}>Editează anunțul</Link></div>}
    {canChange && <form className="stack" onSubmit={submit}>
      {view === 'admin' && <label className="field">Motivul moderării<input name="reason" required maxLength={255} /></label>}
      {error && <p role="alert" className="notice error">{error}</p>}
      <div><button disabled={busy} type="submit">{view === 'mine' ? 'Retrage anunțul' : item.status === 'ACTIVE' ? 'Ascunde anunțul' : 'Restabilește anunțul'}</button></div>
    </form>}
  </div>;
}

export function ListingList({ view = 'public' }: { view?: View }) {
  const [query, setQuery] = useSearchParams();
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(v => v + 1);
  const filters = Object.fromEntries(['q', 'kind', 'condition', 'status', 'sort', 'year', 'semester', 'entryId', 'programCode'].map(name => [name, query.get(name) ?? '']));
  const page = query.get('page') ?? '1';
  const programs = useCatalog<DisciplinePage>('disciplines');
  const endpoint = view === 'public' ? 'listings' : view === 'mine' ? 'listings/mine' : 'admin/listings';
  const result = useCatalog<PageResult<Listing>>(catalogPath(endpoint, { ...filters, page }), version);
  return <div className="stack">
    {view === 'mine' && <div><Link className="button primary" to="/materiale/publica">Publică un anunț</Link></div>}
    <form key={JSON.stringify(filters)} className="card catalog-filters" onSubmit={event => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      setQuery(Object.fromEntries([...values].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value)));
    }}>
      {filters.entryId && <input type="hidden" name="entryId" value={filters.entryId} />}
      <label className="field">Program<select name="programCode" defaultValue={filters.programCode}>
        <option value="">Toate programele</option>
        {filters.programCode && !programs?.data?.programs.some(program => program.code === filters.programCode) && <option value={filters.programCode}>{filters.programCode}</option>}
        {programs?.data?.programs.map(program => <option key={program.code} value={program.code}>{program.name}</option>)}
      </select></label>
      <label className="field">Caută materiale<input name="q" type="search" maxLength={120} defaultValue={filters.q} /></label>
      <label className="field">Tipul ofertei<select name="kind" defaultValue={filters.kind}><option value="">Toate tipurile</option><Options labels={offerNames} /></select></label>
      <label className="field">Stare material<select name="condition" defaultValue={filters.condition}><option value="">Toate stările</option><Options labels={conditionNames} /></select></label>
      {view !== 'public' && <label className="field">Stare anunț<select name="status" defaultValue={filters.status}><option value="">Toate stările</option><Options labels={statusNames} /></select></label>}
      <label className="field">An de studiu<input name="year" type="number" min={1} max={12} defaultValue={filters.year} /></label>
      <label className="field">Semestru<select name="semester" defaultValue={filters.semester}><option value="">Ambele semestre</option><option value="1">Semestrul 1</option><option value="2">Semestrul 2</option></select></label>
      <label className="field">Sortare<select name="sort" defaultValue={filters.sort || 'newest'}>
        <option value="newest">Cele mai recente</option><option value="price-asc">Preț crescător</option><option value="price-desc">Preț descrescător</option>
      </select></label>
      <button className="primary" type="submit">Caută</button>
      {query.size > 0 && <button type="button" onClick={() => setQuery({})}>Resetează filtrele</button>}
    </form>
    {result?.data ? <>
      <p role="status">Rezultate: {result.data.total}</p>
      {result.data.items.length ? <div className="listing-grid">
        {result.data.items.map(item => view === 'public' ? <ListingCard key={item.id} item={item} /> :
          <div className="stack" key={item.id}><ListingCard item={item} /><ListingActions item={item} view={view} refresh={refresh} /></div>)}
      </div> : <p className="card muted">Nu există anunțuri pentru selecția curentă.</p>}
      <Pagination result={result.data} change={next => setQuery({ ...filters, page: String(next) })} />
    </> : <CatalogState result={result} />}
  </div>;
}

export function ListingDetail({ canReserve = false }: { canReserve?: boolean }) {
  const { id } = useParams();
  const result = useCatalog<Listing>('listings/' + encodeURIComponent(id ?? ''));
  const item = result?.data;
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to="/materiale">Înapoi la catalog</Link>
    {item ? <div className="catalog-detail">
      <section className="stack">
        {item.images?.length ? item.images.map((picture, index) => <img key={picture.id} src={picture.url} alt={'Fotografia ' + (index + 1) + ' pentru ' + item.title} />) : <p className="card muted">Anunțul nu are fotografii.</p>}
      </section>
      <section className="card stack">
        <div className="actions"><span className={'offer-tag ' + item.kind.toLowerCase()}>{offerNames[item.kind]}</span><span>{item.reserved ? 'Rezervat' : statusNames[item.status]}</span></div>
        <h1>{item.title}</h1>
        {[item.author, item.edition].filter(Boolean).length > 0 && <p>{[item.author, item.edition].filter(Boolean).join(' · ')}</p>}
        <p>Stare: {conditionNames[item.condition]}</p>
        <p>Disciplina: <Link to={'/discipline/' + item.entryId}>{item.discipline.name}</Link></p>
        {item.priceCents !== null && <p><strong>{formatPrice(item.priceCents)}</strong></p>}
        <p>{item.description}</p>
        <ListingRating listingId={item.id} />
        {canReserve && !item.own && item.status === 'ACTIVE' && <>
          <StartConversation listingId={item.id} />
          <ReportForm listingId={item.id} />
        </>}
        {canReserve && !item.own && !item.reserved && item.status === 'ACTIVE' && <ReserveMaterial listingId={item.id} />}
      </section>
    </div> : <CatalogState result={result} />}
  </main>;
}

export function RecentListings() {
  const result = useCatalog<PageResult<Listing>>('listings?sort=newest');
  return <section className="stack account-recent" aria-labelledby="recent-title">
    <div className="actions"><h2 id="recent-title">Anunțuri recente</h2><Link to="/materiale">Vezi catalogul</Link></div>
    {result?.data ? result.data.items.length ? <div className="listing-grid">{result.data.items.slice(0, 4).map(item => <ListingCard key={item.id} item={item} />)}</div> :
      <p className="card muted">Încă nu sunt materiale publicate.</p> : <CatalogState result={result} />}
  </section>;
}

function ListingFormFields({ item }: { item?: Listing }) {
  const [kind, setKind] = useState<Offer>(item?.kind ?? 'SALE');
  const [entryId, setEntryId] = useState(item?.entryId ?? '');
  const [academicSearch, setAcademicSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const updateSearch = () => { setAcademicSearch(draftSearch.trim()); setDisciplinePage(1); };
  const [disciplinePage, setDisciplinePage] = useState(1);
  const result = useCatalog<DisciplinePage>(catalogPath('disciplines', { q: academicSearch, page: disciplinePage }));
  const entries = result?.data?.items ?? [];
  const [selectedLabel, setSelectedLabel] = useState(item?.discipline.name ?? '');
  return <>
    <label className="field">Titlul materialului<input name="title" required maxLength={160} defaultValue={item?.title} /></label>
    <div className="field-row">
      <label className="field">Autor<input name="author" maxLength={140} defaultValue={item?.author} /></label>
      <label className="field">Ediție<input name="edition" maxLength={100} defaultValue={item?.edition} /></label>
    </div>
    <fieldset className="stack">
      <legend>Disciplină</legend>
      <div className="field-row">
        <label className="field">Filtrează disciplinele<input type="search" maxLength={120} value={draftSearch}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); updateSearch(); } }}
          onChange={event => setDraftSearch(event.target.value)} /></label>
        <div className="catalog-search-action"><button type="button" onClick={updateSearch}>Caută disciplina</button></div>
      </div>
      <label className="field">Poziție în plan<select name="entryId" value={entryId} required onChange={e => {
        setEntryId(e.target.value);
        setSelectedLabel(e.target.selectedOptions[0]?.textContent ?? '');
      }}>
        <option value="">Alege disciplina</option>
        {entryId && !entries.some(entry => entry.id === entryId) && <option value={entryId}>{selectedLabel}</option>}
        {entries.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {entry.program} · anul {entry.year} · sem. {entry.semester} · {entry.academicYear}</option>)}
      </select></label>
      {result?.data ? <>
        {!entries.length && <p className="muted">Nu există discipline verificate pentru căutarea curentă.</p>}
        <Pagination result={result.data} change={setDisciplinePage} />
      </> : <CatalogState result={result} />}
    </fieldset>
    <div className="field-row">
      <label className="field">Starea materialului<select name="condition" defaultValue={item?.condition ?? 'GOOD'}><Options labels={conditionNames} /></select></label>
      <label className="field">Tipul ofertei<select name="kind" value={kind} onChange={e => setKind(e.target.value as Offer)}><Options labels={offerNames} /></select></label>
      {kind === 'SALE' && <label className="field">Preț în lei<input name="price" inputMode="decimal" required defaultValue={item?.priceCents === null || item?.priceCents === undefined ? '' : (item.priceCents / 100).toFixed(2)} /></label>}
    </div>
    <label className="field">Descriere<textarea name="description" required maxLength={3000} rows={5} defaultValue={item?.description} /></label>
  </>;
}

function ListingImages({ item, refresh }: { item: Listing; refresh: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function change(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
      refresh();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }
  return <section className="card stack">
    <h2>Fotografii</h2>
    {item.images?.length ? <ul className="stack">{item.images.map(picture => <li className="actions" key={picture.id}>
      <img src={picture.url} alt="Fotografie a materialului" loading="lazy" />
      <button disabled={busy} type="button" onClick={() => void change(() => catalogRequest('listings/' + item.id + '/images/' + picture.id, 'DELETE'))}>Elimină fotografia</button>
    </li>)}</ul> : <p className="muted">Nu ai încă fotografii pentru anunț.</p>}
    <form className="stack" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      const image = data.get('image');
      if (!(image instanceof File) || !image.size || image.size > 5 * 1024 * 1024) {
        setError('Alege o fotografie de cel mult 5 MiB.');
        return;
      }
      if ((item.images?.length ?? 0) >= 5) {
        setError('Poți adăuga cel mult cinci fotografii per anunț.');
        return;
      }
      void change(async () => {
        await catalogRequest('listings/' + item.id + '/images', 'POST', data);
        form.reset();
      });
    }}>
      <p className="muted">JPEG, PNG sau WebP · maximum 5 MiB per fișier și 5 fotografii per anunț.</p>
      <label className="field">Adaugă o fotografie<input name="image" type="file" accept="image/jpeg,image/png,image/webp" required /></label>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div><button disabled={busy} type="submit">Încarcă fotografia</button></div>
    </form>
  </section>;
}

function ListingEditorForm({ item, refresh }: { item?: Listing; refresh: () => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (name: string) => String(data.get(name) ?? '').trim();
    const kind = field('kind') as Offer;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const input: ListingInput = {
        entryId: field('entryId'), title: field('title'), description: field('description'), author: field('author'),
        edition: field('edition'), condition: field('condition') as Condition, kind, priceCents: listingPrice(kind, field('price')),
      };
      if (!input.title || !input.description || !input.entryId) throw new Error('Titlul, descrierea și disciplina sunt obligatorii.');
      const saved = await catalogRequest<Listing>('listings' + (item ? '/' + item.id : ''), item ? 'PATCH' : 'POST', input);
      if (item) {
        setNotice('Modificările au fost salvate.');
        refresh();
      } else navigate('/materiale/' + saved.id + '/editare', { replace: true });
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }
  return <>
    <form className="card catalog-form stack" onSubmit={save}>
      <ListingFormFields item={item} />
      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice success" role="status">{notice}</p>}
      <div><button className="primary" disabled={busy} type="submit">{item ? 'Salvează modificările' : 'Publică anunțul'}</button></div>
    </form>
    {item && <ListingImages item={item} refresh={refresh} />}
  </>;
}

export function ListingEditor({ edit = false }: { edit?: boolean }) {
  const { id } = useParams();
  const [version, setVersion] = useState(0);
  const result = useCatalog<Listing>(edit ? 'listings/' + encodeURIComponent(id ?? '') : 'listings/mine', version);
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to="/anunturile-mele">Înapoi la anunțurile mele</Link>
    <h1>{edit ? 'Editează anunțul' : 'Publică un anunț'}</h1>
    {edit && result?.data && !result.data.own ? <p role="alert" className="notice error">Poți edita doar propriile anunțuri.</p> : !edit || result?.data ? <ListingEditorForm key={edit ? id : 'nou'} item={edit ? result?.data : undefined} refresh={() => setVersion(v => v + 1)} /> : <CatalogState result={result} />}
  </main>;
}
