import { AdminListingsTable } from './admin-listings';
import { ReportForm } from './reports';
import { StartConversation } from './messages';
import { ListingRating } from './ratings';
import { ReserveMaterial } from './reservations';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { catalogPath, catalogReturn, listingPrice, priceFilter, type Category, type Condition, type DisciplinePage, type Listing, type ListingInput, type Offer, type PageResult } from './catalog-api';
import { CatalogState, categoryNames, conditionNames, errorMessage, formatPrice, ListingCard, offerNames, Pagination, statusNames, useCatalog } from './catalog-ui';

type View = 'public' | 'mine' | 'admin';
const years = Array.from({ length: 12 }, (_, index) => index + 1);

function Options({ labels }: { labels: Record<string, string> }) {
  return <>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</>;
}

function ListingActions({ item, view, refresh }: { item: Listing; view: View; refresh: () => void }) {
  const { pathname, search } = useLocation();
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

  const canChange = view === 'admin' ? ['ACTIVE', 'HIDDEN'].includes(item.status) : item.status === 'ACTIVE' && !item.reserved;
  return <div className="stack">
    {view === 'mine' && item.status === 'ACTIVE' && !item.reserved && <div><Link className="button" to={'/materiale/' + item.id + '/editare'} state={{ returnTo: pathname + search }}>Editează anunțul</Link></div>}
    {canChange && <form className="stack" onSubmit={submit}>
      {view === 'admin' && <label className="field">Motivul moderării<input name="reason" required maxLength={255} /></label>}
      {error && <p role="alert" className="notice error">{error}</p>}
      <div><button disabled={busy} type="submit">{view === 'mine' ? 'Retrage anunțul' : item.status === 'ACTIVE' ? 'Ascunde anunțul' : 'Restabilește anunțul'}</button></div>
    </form>}
  </div>;
}

export function ListingList({ view = 'public' }: { view?: View }) {
  const [query, setQuery] = useSearchParams();
  const { pathname, search } = useLocation();
  const [filterError, setFilterError] = useState('');
  const [disciplineSearch, setDisciplineSearch] = useState('');
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(v => v + 1);
  const filters = Object.fromEntries(['q', 'kind', 'condition', 'status', 'sort', 'year', 'semester', 'entryId', 'programCode', 'category', 'min', 'max'].map(name => [name, query.get(name) ?? '']));
  const page = query.get('page') ?? '1';
  const programs = useCatalog<DisciplinePage>(catalogPath('disciplines', { q: disciplineSearch }));
  let invalidPrices = '';
  let prices = {};
  try { prices = { minPrice: priceFilter(filters.min), maxPrice: priceFilter(filters.max) }; }
  catch (error) { invalidPrices = errorMessage(error); }
  const endpoint = view === 'public' ? 'listings' : view === 'mine' ? 'listings/mine' : 'admin/listings';
  const apiFilters = Object.fromEntries(Object.entries(filters).filter(([key]) => key !== 'min' && key !== 'max'));
  const result = useCatalog<PageResult<Listing>>(catalogPath(endpoint, { ...apiFilters, ...prices, page }), version);
  const ready = Boolean(result?.data);
  useEffect(() => {
    if (!ready) return;
    try {
      const saved: { path?: string; top?: number } = JSON.parse(sessionStorage.getItem('ubook-catalog-position') ?? '{}');
      if (saved.path !== pathname + search || !Number.isFinite(saved.top)) return;
      sessionStorage.removeItem('ubook-catalog-position');
      const frame = requestAnimationFrame(() => window.scrollTo(0, saved.top ?? 0));
      return () => cancelAnimationFrame(frame);
    } catch { /* Unele browsere limitează spațiul local pentru starea paginii. */ }
  }, [ready, pathname, search]);
  return <div className="stack">
    {view === 'mine' && <div><Link className="button primary" to="/materiale/publica" state={{ returnTo: pathname + search }}>Publică un anunț</Link></div>}
    <form key={JSON.stringify(filters)} className="card stack catalog-filter-panel" onSubmit={event => {
      event.preventDefault();
      const values = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value));
      try {
        const min = priceFilter(values.min ?? '');
        const max = priceFilter(values.max ?? '');
        if (min && max && Number(min) > Number(max)) throw new Error('Prețul minim trebuie să fie cel mult egal cu cel maxim.');
        setFilterError('');
        setQuery(values);
      } catch (error) { setFilterError(errorMessage(error)); }
    }}>
      <div className="catalog-filters">
      <label className="field">Caută materiale<input name="q" type="search" maxLength={120} defaultValue={filters.q} /></label>
      <label className="field">Tipul ofertei<select name="kind" defaultValue={filters.kind}><option value="">Toate tipurile</option><Options labels={offerNames} /></select></label>
      <label className="field">Categorie<select name="category" defaultValue={filters.category}><option value="">Toate categoriile</option><Options labels={categoryNames} /></select></label>
      </div>
      <details open={['entryId', 'programCode', 'condition', 'status', 'year', 'semester', 'min', 'max', 'sort'].some(key => filters[key]) || undefined}>
      <summary>Filtre avansate</summary>
      <div className="catalog-filters">
      <label className="field">Găsește o disciplină<input type="search" value={disciplineSearch} maxLength={120} onChange={event => setDisciplineSearch(event.target.value)} /></label>
      <label className="field">Disciplină<select name="entryId" defaultValue={filters.entryId}>
        <option value="">Toate disciplinele</option>
        {filters.entryId && !programs?.data?.items.some(entry => entry.id === filters.entryId) && <option value={filters.entryId}>Disciplina selectată</option>}
        {programs?.data?.items.map(entry => <option key={entry.id} value={entry.id}>{entry.name} · {entry.programCode} · anul {entry.year}</option>)}
      </select></label>
      <label className="field">Program<select name="programCode" defaultValue={filters.programCode}>
        <option value="">Toate programele</option>
        {filters.programCode && !programs?.data?.programs.some(program => program.code === filters.programCode) && <option value={filters.programCode}>{filters.programCode}</option>}
        {programs?.data?.programs.map(program => <option key={program.code} value={program.code}>{program.name}</option>)}
      </select></label>
      <label className="field">Stare material<select name="condition" defaultValue={filters.condition}><option value="">Toate stările</option><Options labels={conditionNames} /></select></label>
      {view !== 'public' && <label className="field">Stare anunț<select name="status" defaultValue={filters.status}><option value="">Toate stările</option><Options labels={statusNames} /></select></label>}
      <label className="field">An de studiu<select name="year" defaultValue={filters.year}><option value="">Toți anii</option>
        {years.map(year => <option value={year} key={year}>Anul {year}</option>)}
      </select></label>
      <label className="field">Preț minim (lei)<input name="min" inputMode="decimal" defaultValue={filters.min} /></label>
      <label className="field">Preț maxim (lei)<input name="max" inputMode="decimal" defaultValue={filters.max} /></label>
      <label className="field">Semestru<select name="semester" defaultValue={filters.semester}><option value="">Ambele semestre</option><option value="1">Semestrul 1</option><option value="2">Semestrul 2</option></select></label>
      <label className="field">Sortare<select name="sort" defaultValue={filters.sort || 'newest'}>
        <option value="newest">Cele mai recente</option><option value="price-asc">Preț crescător</option><option value="price-desc">Preț descrescător</option>
      </select></label>
      </div></details>
      <div className="actions"><button className="primary" type="submit">Caută</button>
      {(query.size > 0 || disciplineSearch || filterError) && <button type="button" onClick={() => { setFilterError(''); setDisciplineSearch(''); setQuery({}); }}>Resetează filtrele</button>}</div>
    </form>
    {(filterError || invalidPrices) && <p role="alert" className="notice error">{filterError || invalidPrices}</p>}
    {invalidPrices ? null : result?.data ? <>
      <p role="status">Rezultate: {result.data.total}</p>
      {result.data.items.length ? view === 'admin' ? <AdminListingsTable items={result.data.items} renderActions={item => <ListingActions item={item} view={view} refresh={refresh} />} /> : <div className="listing-grid">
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
  const { state } = useLocation();
  const returnTo = catalogReturn(state, '/materiale');
  const [photoId, setPhotoId] = useState<string>();
  const photo = item?.images.find(picture => picture.id === photoId) ?? item?.images[0];
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to={returnTo}>Înapoi la listă</Link>
    {item ? <div className="catalog-detail">
      <section className="stack">
        {photo ? <>
          <img src={photo.url} alt={'Fotografia pentru ' + item.title} />
          {item.images.length > 1 && <div className="actions gallery-thumbs" aria-label="Fotografii disponibile">{item.images.map((picture, index) =>
            <button key={picture.id} type="button" aria-label={'Arată fotografia ' + (index + 1)} aria-pressed={photo.id === picture.id} onClick={() => setPhotoId(picture.id)}>
              <img src={picture.url} alt="" loading="lazy" />
            </button>)}</div>}
        </> : <p className="card muted">Anunțul nu are fotografii.</p>}
      </section>
      <section className="card stack">
        <div className="actions"><span className={'offer-tag ' + item.kind.toLowerCase()}>{offerNames[item.kind]}</span><span className="state-label">{item.reserved ? 'Rezervat' : statusNames[item.status]}</span></div>
        <h1>{item.title}</h1>
        {[item.author, item.edition].filter(Boolean).length > 0 && <p>{[item.author, item.edition].filter(Boolean).join(' · ')}</p>}
        <p>{categoryNames[item.category]} · {conditionNames[item.condition]}</p>
        <p>Disciplina: <Link to={'/discipline/' + item.entryId}>{item.discipline.name}</Link></p>
        {item.priceCents !== null && <p><strong className="listing-price">{formatPrice(item.priceCents)}</strong></p>}
        <p>{item.description}</p>
        <section className="stack" aria-label="Studentul care a publicat">
          <h2>{item.own ? 'Anunțul tău' : 'Studentul care a publicat'}</h2>
          <ListingRating listingId={item.id} />
        </section>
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
  const [faculty, setFaculty] = useState('');
  const [program, setProgram] = useState('');
  const [year, setYear] = useState('');
  const [semester, setSemester] = useState('');
  const options = useCatalog<DisciplinePage>('disciplines');
  const programs = useCatalog<DisciplinePage>(catalogPath('disciplines', { faculty }));
  function changeContext(change: (value: string) => void, value: string) {
    change(value);
    setEntryId('');
    setDisciplinePage(1);
  }
  const updateSearch = () => { setAcademicSearch(draftSearch.trim()); setDisciplinePage(1); };
  const [disciplinePage, setDisciplinePage] = useState(1);
  const result = useCatalog<DisciplinePage>(catalogPath('disciplines', { q: academicSearch, faculty, program, year, semester, page: disciplinePage }));
  const entries = result?.data?.items ?? [];
  const [selectedLabel, setSelectedLabel] = useState(item?.discipline.name ?? '');
  return <>
    <label className="field">Titlul materialului (obligatoriu)<input name="title" required maxLength={160} defaultValue={item?.title} /></label>
    <div className="field-row">
      <label className="field">Autor (opțional)<input name="author" maxLength={140} defaultValue={item?.author} /></label>
      <label className="field">Ediție (opțional)<input name="edition" maxLength={100} defaultValue={item?.edition} /></label>
    </div>
    <fieldset className="stack">
      <legend>Alegerea disciplinei</legend>
      <div className="field-row">
        <label className="field">Facultate<select value={faculty} onChange={event => {
          changeContext(setFaculty, event.target.value);
          setProgram('');
        }}><option value="">Toate facultățile</option>
          {options?.data?.faculties.map(name => <option key={name}>{name}</option>)}
        </select></label>
        <label className="field">Program de studii<select value={program} onChange={event => changeContext(setProgram, event.target.value)}>
          <option value="">Toate programele</option>
          {programs?.data?.programs.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select></label>
        <label className="field">An de studiu<select value={year} onChange={event => changeContext(setYear, event.target.value)}>
          <option value="">Toți anii</option>{years.map(item => <option key={item} value={item}>Anul {item}</option>)}
        </select></label>
        <label className="field">Semestru<select value={semester} onChange={event => changeContext(setSemester, event.target.value)}>
          <option value="">Ambele semestre</option><option value="1">Semestrul 1</option><option value="2">Semestrul 2</option>
        </select></label>
      </div>
      <div className="field-row">
        <label className="field">Filtrează disciplinele<input type="search" maxLength={120} value={draftSearch}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); updateSearch(); } }}
          onChange={event => setDraftSearch(event.target.value)} /></label>
        <div className="catalog-search-action"><button type="button" onClick={updateSearch}>Caută disciplina</button></div>
      </div>
      <label className="field">Disciplină (obligatoriu)<select name="entryId" value={entryId} required onChange={e => {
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
      <label className="field">Categorie (obligatoriu)<select name="category" defaultValue={item?.category ?? "BOOK"}><Options labels={categoryNames} /></select></label>
      <label className="field">Starea materialului<select name="condition" defaultValue={item?.condition ?? 'GOOD'}><Options labels={conditionNames} /></select></label>
      <label className="field">Tipul ofertei<select name="kind" value={kind} onChange={e => setKind(e.target.value as Offer)}><Options labels={offerNames} /></select></label>
      {kind === 'SALE' && <label className="field">Preț în lei (obligatoriu)<input name="price" inputMode="decimal" required defaultValue={item?.priceCents === null || item?.priceCents === undefined ? '' : (item.priceCents / 100).toFixed(2)} /></label>}
    </div>
    <label className="field">Descriere (obligatoriu)<textarea name="description" required maxLength={3000} rows={5} defaultValue={item?.description} /></label>
  </>;
}

function ImagePreview({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (image.current) image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={image} alt={'Previzualizare pentru ' + file.name} />;
}

async function uploadPhoto(id: string, file: File) {
  const picture = new FormData();
  picture.set('image', file);
  await catalogRequest('listings/' + id + '/images', 'POST', picture);
}

function ListingEditorForm({ item, refresh, returnTo }: { item?: Listing; refresh: () => void; returnTo: string }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [savedId, setSavedId] = useState(item?.id);
  const [uploading, setUploading] = useState(false);
  const [newPhotos, setNewPhotos] = useState(0);

  async function removePhoto(photoId: string) {
    if (!item) return;
    setBusy(true);
    setPhotoError('');
    try {
      await catalogRequest('listings/' + item.id + '/images/' + photoId, 'DELETE');
      refresh();
    } catch (issue) { setPhotoError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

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
        edition: field('edition'), category: field('category') as Category, condition: field('condition') as Condition, kind, priceCents: listingPrice(kind, field('price')),
      };
      if (!input.title || !input.description || !input.entryId) throw new Error('Titlul, descrierea și disciplina sunt obligatorii.');
      const saved = await catalogRequest<Listing>('listings' + (savedId ? '/' + savedId : ''), savedId ? 'PATCH' : 'POST', input);
      setSavedId(saved.id);
      setUploading(true);
      const failed: File[] = [];
      for (const file of files) {
        try { await uploadPhoto(saved.id, file); }
        catch { failed.push(file); }
      }
      setFiles(failed);
      if (!item) setNewPhotos(count => count + files.length - failed.length);
      if (failed.length) {
        setPhotoError('Anunțul a fost salvat. Unele fotografii nu au putut fi încărcate. Le poți reîncerca sau elimina din selecție.');
        if (item) refresh();
        return;
      }
      if (item) {
        setNotice('Modificările au fost salvate.');
        refresh();
      } else navigate('/materiale/' + saved.id, { replace: true, state: { returnTo } });
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
      setUploading(false);
    }
  }
  return <>
    <form className="card catalog-form stack" onSubmit={save}>
      <ListingFormFields item={item} />
      <fieldset className="stack">
        <legend>Fotografii (opțional)</legend>
        <p className="muted">JPEG, PNG sau WebP. Maximum 5 fotografii a câte 5 MiB.</p>
        {item?.images?.length ? <ul className="photo-previews">{item.images.map(picture => <li key={picture.id} className="stack">
          <img src={picture.url} alt="Fotografie salvată" />
          <button disabled={busy} type="button" onClick={() => void removePhoto(picture.id)}>Elimină fotografia salvată</button>
        </li>)}</ul> : null}
        <label className="field">Selectează fotografii<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy}
          onChange={event => {
            const selection = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            const combined = [...files, ...selection];
            if (combined.length + (item?.images.length ?? newPhotos) > 5 || selection.some(file => file.size === 0 || file.size > 5 * 1024 * 1024)) {
              setPhotoError('Alege cel mult cinci fotografii în total, cu maximum 5 MiB per fișier.');
              return;
            }
            setPhotoError('');
            setFiles(combined);
          }} /></label>
        {files.length > 0 && <ul className="photo-previews">{files.map((file, index) => <li key={index} className="stack">
          <ImagePreview file={file} />
          <button disabled={busy} type="button" onClick={() => setFiles(previous => previous.filter((_, i) => i !== index))}>Elimină din selecție</button>
        </li>)}</ul>}
        {photoError && <p className="notice error" role="alert">{photoError}</p>}
      </fieldset>
      {error && <p className="notice error" role="alert">{error}</p>}
      {notice && <p className="notice success" role="status">{notice}</p>}
      <div className="actions">
        <button className="primary" disabled={busy} type="submit">{uploading ? 'Se încarcă fotografiile…' : savedId ? 'Salvează modificările' : 'Publică anunțul'}</button>
        {!busy && <Link to={returnTo}>{savedId && !item ? 'Înapoi la listă' : 'Anulează'}</Link>}
      </div>
    </form>

  </>;
}

export function ListingEditor({ edit = false }: { edit?: boolean }) {
  const { id } = useParams();
  const { state } = useLocation();
  const returnTo = catalogReturn(state, '/anunturile-mele');
  const [version, setVersion] = useState(0);
  const result = useCatalog<Listing>(edit ? 'listings/' + encodeURIComponent(id ?? '') : 'listings/mine', version);
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to={returnTo}>Înapoi la listă</Link>
    <h1>{edit ? 'Editează anunțul' : 'Publică un anunț'}</h1>
    {edit && result?.data && !result.data.own ? <p role="alert" className="notice error">Poți edita doar propriile anunțuri.</p> : !edit || result?.data ? <ListingEditorForm key={edit ? id : 'nou'} item={edit ? result?.data : undefined} returnTo={returnTo} refresh={() => setVersion(v => v + 1)} /> : <CatalogState result={result} />}
  </main>;
}
