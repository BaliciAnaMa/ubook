import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Bell, BookOpen, CalendarCheck, ChevronDown, GraduationCap, Heart, LibraryBig, Menu, MessagesSquare, Plus, Repeat2, Search, Tag, UserRound } from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import type { Session } from './api';
import { useUnreadMessages } from './messages';
import { RecentListings } from './catalog';
import { CatalogState, useCatalog } from './catalog-ui';

const UnreadMessages = createContext<number | undefined>(undefined);

const navigation = [
  { label: 'Descoperă', links: [
    { path: '/cont', label: 'Acasă', icon: GraduationCap },
    { path: '/materiale', label: 'Catalog', icon: BookOpen },
    { path: '/discipline', label: 'Discipline', icon: LibraryBig },
  ] },
  { label: 'Activitatea ta', links: [
    { path: '/anunturile-mele', label: 'Anunțurile mele', icon: Tag },
    { path: '/lista-de-dorinte', label: 'Lista de dorințe', icon: Heart },
    { path: '/rezervari', label: 'Rezervări', icon: CalendarCheck },
    { path: '/schimburi', label: 'Schimburi', icon: Repeat2 },
    { path: '/mesaje', label: 'Mesaje', icon: MessagesSquare },
  ] },
  { label: 'Cont', links: [
    { path: '/profil', label: 'Profil', icon: UserRound },
  ] },
];

export function StudentLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const current = navigation.flatMap(group => group.links)
    .find(({ path }) => pathname === path || pathname.startsWith(path + '/'));
  const unread = useUnreadMessages();

  return <div className="student-layout">
    <aside className="student-sidebar" onKeyDown={event => {
      if (event.key !== 'Escape' || !menuOpen) return;
      setMenuOpen(false);
      menuButton.current?.focus();
    }}>
      <button ref={menuButton} className="student-menu-toggle" type="button" aria-label="Meniu Student"
        aria-expanded={menuOpen} aria-controls="student-nav" onClick={() => setMenuOpen(value => !value)}>
        <Menu aria-hidden="true" size={20} />
        <span>{current?.label ?? 'Meniu Student'}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      <nav className="student-navigation" id="student-nav" aria-label="Navigare Student" data-open={menuOpen}>
        {navigation.map(({ label, links }) => <div className="student-nav-group" key={label}>
          <p>{label}</p>
          <ul className="plain-list">
            {links.map(({ path, label: title, icon: Icon }) => <li key={path}>
              <NavLink to={path} end={path === '/cont'} onClick={() => {
                if (!menuOpen) return;
                setMenuOpen(false);
                requestAnimationFrame(() => document.getElementById('continut')?.focus());
              }}>
                <Icon size={19} aria-hidden="true" />
                <span>{title}</span>
                {path === '/mesaje' && Boolean(unread) && <span className="student-nav-count" aria-label={unread + ' mesaje necitite'}>{unread}</span>}
              </NavLink>
            </li>)}
          </ul>
        </div>)}
      </nav>
    </aside>
    <div className="student-content"><UnreadMessages.Provider value={unread}>{children}</UnreadMessages.Provider></div>
  </div>;
}

export function StudentDashboard({ illustration }: { illustration: ReactNode }) {
  const navigate = useNavigate();
  const reservations = useCatalog<{ items: { id: string; title: string; status: string }[]; totalActive: number; totalHandoverNotices: number }>('reservations');
  const unread = useContext(UnreadMessages);
  const exchanges = useCatalog<{ items: { id: string; give: string; receive: string; status: string }[]; totalPending: number }>('exchanges');
  const active = reservations?.data?.items.filter(item => item.status === 'ACTIVE').slice(0, 3);
  const proposals = exchanges?.data?.items.filter(item => item.status === 'PENDING').slice(0, 3);

  return <main className="stack student-dashboard-page" id="continut" tabIndex={-1}>
    <section className="student-hero" aria-labelledby="bun-venit">
      <div className="stack">
        <h1 id="bun-venit">Materiale pentru următorul curs</h1>
        <p>Caută cărți și materiale de studiu sau dă mai departe ce nu mai folosești.</p>
        <form action="/materiale" className="student-market-search" onSubmit={event => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          navigate(q ? '/materiale?' + new URLSearchParams({ q }).toString() : '/materiale');
        }}>
          <label className="field">Caută în catalog
            <span className="student-search-input"><Search size={18} aria-hidden="true" />
              <input type="search" name="q" maxLength={120} placeholder="Titlu, autor sau disciplină" />
            </span>
          </label>
          <button type="submit" className="primary">Caută</button>
        </form>
        <div className="actions student-hero-actions">
          <Link className="button" to="/materiale/publica" state={{ returnTo: '/cont' }}><Plus size={18} aria-hidden="true" />Publică un anunț</Link>
          <Link className="student-text-link" to="/discipline">Vezi disciplinele <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="student-hero-art">{illustration}</div>
    </section>
    <RecentListings />
    <section className="stack" aria-labelledby="student-activity-title">
      <h2 id="student-activity-title">Activitatea ta</h2>
      <div className="student-summary">
        <article className="card stack student-activity">
          <div className="student-activity-heading"><span className="pictogram gift"><CalendarCheck size={19} aria-hidden="true" /></span>
            <h3>Rezervări active</h3>
            {reservations?.data && <strong className="summary-number">{reservations.data.totalActive}</strong>}
          </div>
          {!active ? <CatalogState result={reservations} /> : active.length
            ? <ul className="plain-list">{active.map(item => <li key={item.id}>{item.title}</li>)}</ul>
            : <p className="muted">Nu ai rezervări active.</p>}
          {Boolean(reservations?.data?.totalHandoverNotices) && <p className="state-label">Confirmări în așteptare: {reservations?.data?.totalHandoverNotices}</p>}
          <Link className="student-text-link" to="/rezervari">Vezi rezervările <ArrowRight size={16} aria-hidden="true" /></Link>
        </article>
        <article className="card stack student-activity">
          <div className="student-activity-heading"><span className="pictogram"><MessagesSquare size={19} aria-hidden="true" /></span>
            <h3>Mesaje necitite</h3>
            {unread !== undefined && <strong className="summary-number">{unread}</strong>}
          </div>
          {unread === undefined && <p className="muted">Numărul mesajelor este momentan indisponibil.</p>}
          {unread === 0 && <p className="muted">Ai citit toate mesajele.</p>}
          <Link className="student-text-link" to="/mesaje">Deschide mesajele <ArrowRight size={16} aria-hidden="true" /></Link>
        </article>
        <article className="card stack student-activity">
          <div className="student-activity-heading"><span className="pictogram swap"><Repeat2 size={19} aria-hidden="true" /></span>
            <h3>Propuneri de schimb</h3>
            {exchanges?.data && <strong className="summary-number">{exchanges.data.totalPending}</strong>}
          </div>
          {!proposals ? <CatalogState result={exchanges} /> : proposals.length
            ? <ul className="plain-list">{proposals.map(item => <li key={item.id}>{item.give} → {item.receive}</li>)}</ul>
            : <p className="muted">Nu ai propuneri în așteptare.</p>}
          <Link className="student-text-link" to="/schimburi">Vezi schimburile <ArrowRight size={16} aria-hidden="true" /></Link>
        </article>
      </div>
    </section>
  </main>;
}

export function StudentProfile({ session }: { session: Session }) {
  return <main className="stack" id="continut" tabIndex={-1}>
    <h1>Profilul meu</h1>
    <section className="card account-profile stack student-profile" aria-label="Datele contului Student">
      <div className="student-profile-heading">
        <span className="pictogram"><UserRound size={23} aria-hidden="true" /></span>
        <h2>Detaliile contului</h2>
      </div>
      <dl><div><dt>Adresă instituțională</dt><dd>{session.email}</dd></div><div><dt>Rol</dt><dd>Student</dd></div></dl>
      <div><Link className="button" to="/notificari"><Bell size={17} aria-hidden="true" />Notificări</Link></div>
    </section>
  </main>;
}
