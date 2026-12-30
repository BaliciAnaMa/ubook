import { MessageAlerts } from './messages';
import { ExchangeAlerts } from './exchanges';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { catalogRequest } from './api';
import { catalogPath, type DisciplinePage } from './catalog-api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

type Wish = { id: string; entryId: string; keyword: string; discipline: { id: string; name: string } };
type Notice = { id: string; listingId: string; title: string | null; available: boolean; readAt: string | null };
type Notices = { items: Notice[]; total: number; pageSize: number; unread: number };

export function WishEditor({ entryId, onSaved }: { entryId?: string; onSaved?: () => void }) {
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const disciplines = useCatalog<DisciplinePage>(entryId ? '' : catalogPath('disciplines', { q: search }));
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const data = new FormData(event.currentTarget);
      const keyword = String(data.get('keyword') ?? '').trim();
      await catalogRequest('wishlist', 'POST', { entryId: entryId ?? data.get('entryId'), keyword });
      onSaved?.();
      setFailed(false);
      setMessage('Dorința a fost salvată.');
    } catch (error) {
      setFailed(true);
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return <form className="card stack" onSubmit={save}>
    {entryId && <h2>Lista de dorințe</h2>}
    {!entryId && <>
      <label className="field">Caută disciplina<input type="search" maxLength={120} value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label className="field">Disciplină<select name="entryId" required defaultValue=""><option value="">Alege disciplina</option>
        {disciplines?.data?.items.map(item => <option value={item.id} key={item.id}>{item.name} · {item.programCode} · {item.academicYear}</option>)}
      </select></label>
      {disciplines?.data ? !disciplines.data.items.length && <p className="muted">Nu există discipline pentru căutarea curentă.</p> : <CatalogState result={disciplines} />}
    </>}
    <label className="field">Titlul sau cuvintele-cheie ale materialului (opțional)<input name="keyword" maxLength={120} /></label>
    <div><button type="submit" disabled={busy}>Adaugă o dorință</button></div>
    {message && <p role={failed ? 'alert' : 'status'}>{message}</p>}
  </form>;
}

export function WishlistPage() {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const result = useCatalog<{ items: Wish[] }>('wishlist', version);
  async function remove(id: string) {
    setBusy(true);
    setError('');
    try {
      await catalogRequest('wishlist/' + id, 'DELETE');
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Lista de dorințe</h1>
    <details><summary className="button">Adaugă o dorință</summary><WishEditor onSaved={() => setVersion(value => value + 1)} /></details>
    <Link to="/notificari">Vezi potrivirile din notificări</Link>
    {error && <p role="alert">{error}</p>}
    {result?.data ? result.data.items.length ? <ul className="stack">{result.data.items.map(item => <li className="card stack activity-card" key={item.id}>
      <Link to={'/discipline/' + item.entryId}>{item.discipline.name}</Link>
      {item.keyword && <p>{item.keyword}</p>}
      <div><button type="button" disabled={busy} onClick={() => void remove(item.id)}>Elimină dorința</button></div>
    </li>)}</ul> : <p>Nu ai încă dorințe salvate.</p> : <CatalogState result={result} />}
  </main>;
}

export function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const result = useCatalog<Notices>('notifications?page=' + page, version);
  const reservations = useCatalog<{ totalHandoverNotices: number }>('reservations');
  async function read(id: string) {
    setError('');
    try {
      await catalogRequest('notifications/' + id + '/read', 'PATCH');
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
  }
  const data = result?.data;
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Notificări</h1>
    <ExchangeAlerts />
    <MessageAlerts />
    {Boolean(reservations?.data?.totalHandoverNotices) && <Link to="/rezervari">Confirmări de predare sau primire în așteptare: {reservations?.data?.totalHandoverNotices}</Link>}
    {error && <p role="alert">{error}</p>}
    {data ? <>
      <p>Necitite: {data.unread}</p>
      {data.items.length ? <ul className="stack">{data.items.map(item => <li className="card stack activity-card" key={item.id}>
        {item.available ? <Link to={'/materiale/' + item.listingId}>{item.title}</Link> : <p>Anunț indisponibil</p>}
        {!item.readAt && <div><button type="button" onClick={() => void read(item.id)}>Marchează ca citită</button></div>}
      </li>)}</ul> : <p>Nu ai notificări în această pagină.</p>}
      {data.total > data.pageSize && <nav className="actions" aria-label="Paginare notificări">
        <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Pagina anterioară</button>
        <button type="button" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Pagina următoare</button>
      </nav>}
    </> : <CatalogState result={result} />}
  </main>;
}
