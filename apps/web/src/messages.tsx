import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, Pagination, useCatalog } from './catalog-ui';
import type { PageResult } from './catalog-api';
import { ReportForm } from './reports';

type Conversation = { id: string; listingId: string; title: string; unread: number };
type Message = { id: string; text: string; own: boolean; readAt: string | null; createdAt: string };
type Thread = PageResult<Message> & { id: string; listingId: string; title: string };
const formatDate = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'short', timeStyle: 'short' });

function MessageForm({ send, label }: { send: (text: string) => Promise<void>; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get('text') ?? '').trim();
    if (!text) return setError('Scrie un mesaj.');
    setBusy(true);
    setError('');
    try { await send(text); form.reset(); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <form className="stack" onSubmit={submit}>
    <label className="field">{label}<textarea name="text" rows={3} required maxLength={2000} /></label>
    {error && <p role="alert">{error}</p>}
    <div><button type="submit" disabled={busy}>Trimite mesajul</button></div>
  </form>;
}

export function StartConversation({ listingId }: { listingId: string }) {
  const navigate = useNavigate();
  return <details><summary>Scrie titularului</summary><MessageForm label="Mesaj privat" send={async text => {
    const result = await catalogRequest<{ conversationId: string }>('messages/conversations', 'POST', { listingId, text });
    navigate('/mesaje/' + result.conversationId);
  }} /></details>;
}

export function MessageAlerts() {
  const result = useCatalog<{ unread: number }>('messages/conversations');
  const count = result?.data?.unread ?? 0;
  return <p><Link to="/mesaje">{count ? `Mesaje private necitite: ${count}` : 'Vezi mesajele private'}</Link></p>;
}

export function Inbox() {
  const [query, setQuery] = useSearchParams();
  const page = query.get('page') ?? '1';
  const result = useCatalog<PageResult<Conversation> & { unread: number }>('messages/conversations?page=' + encodeURIComponent(page));
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Mesaje private</h1>
    {result?.data ? <>
      <p>Mesaje necitite: {result.data.unread}</p>
      {result.data.items.length ? <ul className="stack">{result.data.items.map(item => <li key={item.id} className="card">
        <Link to={'/mesaje/' + item.id}>{item.title}</Link>{item.unread > 0 && <span> · {item.unread} necitite</span>}
      </li>)}</ul> : <p>Nu ai conversații. Poți iniția una din pagina unui anunț.</p>}
      <Pagination result={result.data} change={next => setQuery({ page: String(next) })} />
    </> : <CatalogState result={result} />}
  </main>;
}

export function ConversationPage() {
  const { id } = useParams();
  const [query, setQuery] = useSearchParams();
  const page = query.get('page') ?? '1';
  const [version, refresh] = useState(0);
  const [readError, setReadError] = useState('');
  const endpoint = 'messages/conversations/' + encodeURIComponent(id ?? '');
  const result = useCatalog<Thread>(endpoint + '?page=' + encodeURIComponent(page), version);
  const thread = result?.data;

  useEffect(() => {
    const messageIds = thread?.items.filter(item => !item.own && item.readAt === null).map(item => item.id);
    if (!messageIds?.length) return;
    void catalogRequest(endpoint + '/read', 'PATCH', { messageIds }).catch(() => setReadError('Mesajele nu au putut fi marcate drept citite.'));
  }, [thread, endpoint]);

  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <Link to="/mesaje">Înapoi la mesaje</Link>
    {thread ? <>
      <h1>{thread.title}</h1>
      {readError && <p role="alert">{readError}</p>}
      <ol className="stack">{thread.items.map(item => <li className="card stack" key={item.id}>
        <div className="actions"><strong>{item.own ? 'Tu' : 'Celălalt participant'}</strong><time dateTime={item.createdAt}>{formatDate.format(new Date(item.createdAt))}</time></div>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.text}</p>
        {!item.own && <ReportForm listingId={thread.listingId} messageId={item.id} />}
      </li>)}</ol>
      <Pagination result={thread} change={next => setQuery({ page: String(next) })} />
      <MessageForm label="Răspuns" send={async text => {
        await catalogRequest(endpoint, 'POST', { text });
        setQuery({});
        refresh(value => value + 1);
      }} />
      <div><button type="button" onClick={() => refresh(value => value + 1)}>Verifică mesajele noi</button></div>
    </> : <CatalogState result={result} />}
  </main>;
}
