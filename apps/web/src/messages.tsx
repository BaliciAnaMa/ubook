import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, MessageCircle, Search, Send } from 'lucide-react';
import { ApiError, catalogRequest } from './api';
import { CatalogState, errorMessage, Pagination } from './catalog-ui';
import { catalogPath, type PageResult } from './catalog-api';
import { ReportForm } from './reports';
import './messages.css';

type Peer = { label: string; initials: string };
type Conversation = {
  id: string; listingId: string; title: string; unread: number; peer: Peer;
  lastMessageAt: string; lastMessage: { text: string; own: boolean } | null;
};
type Message = { id: string; text: string; own: boolean; readAt: string | null; createdAt: string };
type Thread = PageResult<Message> & { id: string; listingId: string; title: string; peer: Peer };
type ChatResult<T> = { path: string; data?: T; error?: string };

const formatDate = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'short', timeStyle: 'short' });
const updates = 'ubook:mesaje-actualizate';

function announceChange() {
  window.dispatchEvent(new Event(updates));
}

function useChatQuery<T>(path: string, delay: number, version = 0, updatesOnWrite = false) {
  const [result, setResult] = useState<ChatResult<T>>();
  useEffect(() => {
    let mounted = true;
    let pending = false;
    let rerun = false;
    let timer: number | undefined;
    let sessionVersion = 0;

    async function refresh() {
      window.clearTimeout(timer);
      if (!mounted || document.hidden) return;
      if (pending) {
        rerun = true;
        return;
      }
      pending = true;
      const versionAtRequest = sessionVersion;
      let allowed = true;
      try {
        const data = await catalogRequest<T>(path);
        if (mounted && versionAtRequest === sessionVersion) setResult({ path, data });
      } catch (error) {
        allowed = !(error instanceof ApiError && [401, 403, 404].includes(error.status));
        if (mounted && versionAtRequest === sessionVersion) setResult(previous => ({
          path, error: errorMessage(error),
          ...(allowed && previous?.path === path ? { data: previous.data } : {}),
        }));
      } finally {
        pending = false;
        if (mounted && !document.hidden) {
          if (rerun) {
            rerun = false;
            void refresh();
          } else if (delay > 0 && allowed) timer = window.setTimeout(refresh, delay);
        }
      }
    }

    function sessionChanged(event: StorageEvent) {
      if (event.key !== 'ubook-sesiune-modificata') return;
      sessionVersion++;
      setResult(undefined);
      void refresh();
    }

    void refresh();
    window.addEventListener('storage', sessionChanged);
    document.addEventListener('visibilitychange', refresh);
    if (updatesOnWrite) window.addEventListener(updates, refresh);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
      window.removeEventListener('storage', sessionChanged);
      document.removeEventListener('visibilitychange', refresh);
      if (updatesOnWrite) window.removeEventListener(updates, refresh);
    };
  }, [path, delay, version, updatesOnWrite]);
  return result?.path === path ? result : undefined;
}

export function useUnreadMessages() {
  return useChatQuery<{ unread: number }>('messages/conversations/unread', 20000, 0, true)?.data?.unread;
}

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
    finally { setBusy(false); form.querySelector('textarea')?.focus(); }
  }
  return <form className="chat-composer stack" onSubmit={submit}>
    <label className="field">{label}<textarea name="text" rows={2} required maxLength={2000} /></label>
    {error && <p role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={busy}><Send size={17} aria-hidden="true" /> Trimite mesajul</button>
  </form>;
}

export function StartConversation({ listingId }: { listingId: string }) {
  const navigate = useNavigate();
  return <details><summary>Scrie titularului</summary><MessageForm label="Mesaj privat" send={async text => {
    const result = await catalogRequest<{ conversationId: string }>('messages/conversations', 'POST', { listingId, text });
    announceChange();
    navigate('/mesaje/' + result.conversationId);
  }} /></details>;
}

export function MessageAlerts() {
  const count = useUnreadMessages();
  return <p><Link to="/mesaje">{count ? `Mesaje private necitite: ${count}` : 'Vezi mesajele private'}</Link></p>;
}

function Avatar({ peer }: { peer: Peer }) {
  return <span className="chat-avatar" aria-hidden="true">{peer.initials}</span>;
}

function ThreadPanel({ id, currentPage, changePage, back }: {
  id: string; currentPage: string; changePage: (page: number) => void; back: string;
}) {
  const endpoint = 'messages/conversations/' + encodeURIComponent(id);
  const [version, setVersion] = useState(0);
  const result = useChatQuery<Thread>(catalogPath(endpoint, { page: currentPage }), currentPage === '1' ? 6500 : 0, version);
  const thread = result?.data;
  const unreadKey = useRef('');
  const [readError, setReadError] = useState(false);
  const transcript = useRef<HTMLOListElement>(null);
  const followLatest = useRef(true);
  const latestId = thread?.items.at(-1)?.id;

  useEffect(() => {
    if (transcript.current && followLatest.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [latestId]);

  useEffect(() => {
    if (document.hidden) return;
    const messageIds = thread?.items.filter(item => !item.own && item.readAt === null).map(item => item.id);
    if (!messageIds?.length) return;
    const key = messageIds.join(':');
    if (unreadKey.current === key) return;
    unreadKey.current = key;
    let active = true;
    void catalogRequest(endpoint + '/read', 'PATCH', { messageIds }).then(() => {
      if (active) setReadError(false);
      announceChange();
    }).catch(() => {
      if (unreadKey.current === key) unreadKey.current = '';
      if (active) setReadError(true);
    });
    return () => { active = false; };
  }, [thread, endpoint]);

  return <section className="chat-thread" aria-label="Conversația selectată">
    <div className="chat-heading stack">
      <Link className="chat-back" to={back}><ArrowLeft size={17} aria-hidden="true" /> Înapoi la conversații</Link>
      {thread && <div className="chat-heading-person">
        <Avatar peer={thread.peer} />
        <div>
          <h2>{thread.peer.label}</h2>
          <Link to={'/materiale/' + thread.listingId}><BookOpen size={15} aria-hidden="true" /> {thread.title}</Link>
        </div>
      </div>}
    </div>
    {readError && <p className="notice" role="status">Marcarea ca citit va fi încercată din nou la următoarea actualizare.</p>}
    {result?.error && thread && <p className="notice error" role="status">{result.error}</p>}
    {thread ? <>
      <ol className="chat-transcript" role="log" aria-label="Mesajele conversației" tabIndex={0}
        ref={transcript} onScroll={event => {
          const log = event.currentTarget;
          followLatest.current = log.scrollHeight - log.scrollTop - log.clientHeight < 100;
        }}>
        {thread.items.map(item => <li className="chat-bubble" data-own={item.own} key={item.id}>
          <span className="chat-bubble-author">{item.own ? 'Tu' : thread.peer.label}</span>
          <p>{item.text}</p>
          <time dateTime={item.createdAt}>{formatDate.format(new Date(item.createdAt))}</time>
          {!item.own && <ReportForm listingId={thread.listingId} messageId={item.id} />}
        </li>)}
      </ol>
      <Pagination result={thread} change={changePage} />
      <MessageForm label="Răspuns" send={async text => {
        await catalogRequest(endpoint, 'POST', { text });
        followLatest.current = true;
        changePage(1);
        setVersion(value => value + 1);
        announceChange();
      }} />
    </> : <CatalogState result={result} />}
  </section>;
}

function ConversationWorkspace({ id }: { id?: string }) {
  const [query, setQuery] = useSearchParams();
  const search = query.get('q') ?? '';
  const inboxPage = query.get('lista') ?? '1';
  const threadPage = query.get('page') ?? '1';
  const result = useChatQuery<PageResult<Conversation> & { unread: number }>(
    catalogPath('messages/conversations', { page: inboxPage, q: search }), 12000, 0, true,
  );
  const inboxLocation = (id?: string) => catalogPath('/mesaje' + (id ? '/' + id : ''), {
    q: search, lista: inboxPage === '1' ? '' : inboxPage,
  });

  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Mesaje private</h1>
    <div className="chat-workspace" data-thread-open={!!id}>
      <section className="chat-inbox stack" aria-label="Conversații">
        <form className="chat-search" key={search} role="search" onSubmit={event => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          setQuery(previous => {
            const next = new URLSearchParams(previous);
            if (q) next.set('q', q);
            else next.delete('q');
            next.delete('lista');
            return next;
          });
        }}>
          <label className="field">Caută conversații<input name="q" type="search" defaultValue={search} maxLength={120} placeholder="Titlul materialului" /></label>
          <button type="submit" aria-label="Caută"><Search size={18} aria-hidden="true" /></button>
          {search && <button type="button" onClick={() => setQuery(previous => {
            const next = new URLSearchParams(previous);
            next.delete('q');
            next.delete('lista');
            return next;
          })}>Resetează</button>}
        </form>
        {result?.error && result.data && <p className="notice error" role="status">{result.error}</p>}
        {result?.data ? <>
          <p className="muted chat-counter">Mesaje necitite: {result.data.unread}</p>
          {result.data.items.length ? <ul className="chat-conversations">{result.data.items.map(item => <li key={item.id}>
            <Link to={inboxLocation(item.id)} className="chat-preview" aria-current={item.id === id ? 'page' : undefined}>
              <Avatar peer={item.peer} />
              <div className="chat-preview-text">
                <strong>{item.peer.label}</strong>
                <span>{item.title}</span>
                {item.lastMessage && <span className="muted">{item.lastMessage.own ? 'Tu: ' : ''}{item.lastMessage.text}</span>}
              </div>
              <div className="chat-preview-meta">
                <time dateTime={item.lastMessageAt}>{formatDate.format(new Date(item.lastMessageAt))}</time>
                {item.unread > 0 && <span className="chat-unread" aria-label={item.unread + ' mesaje necitite'}>{item.unread}</span>}
              </div>
            </Link>
          </li>)}</ul> : <p>{search ? 'Nu s-au găsit conversații.' : 'Nu ai conversații. Poți iniția una din pagina unui anunț.'}</p>}
          <Pagination result={result.data} change={page => setQuery(previous => {
            const next = new URLSearchParams(previous);
            if (page === 1) next.delete('lista');
            else next.set('lista', String(page));
            return next;
          })} />
        </> : <CatalogState result={result} />}
      </section>
      {id ? <ThreadPanel key={id + ':' + threadPage} id={id} currentPage={threadPage} back={inboxLocation()} changePage={page => setQuery(previous => {
        if (page === 1 && !previous.has('page')) return previous;
        const next = new URLSearchParams(previous);
        if (page === 1) next.delete('page');
        else next.set('page', String(page));
        return next;
      })} /> : <section className="chat-empty stack" aria-label="Conversația selectată">
        <MessageCircle size={34} aria-hidden="true" /><h2>Alege o conversație</h2>
      </section>}
    </div>
  </main>;
}

export function Inbox() {
  return <ConversationWorkspace />;
}

export function ConversationPage() {
  const { id } = useParams();
  return <ConversationWorkspace id={id} />;
}
