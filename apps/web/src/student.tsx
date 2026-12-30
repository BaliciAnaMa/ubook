import { createContext, useContext, useState, type ReactNode } from 'react';
import { Bell, BookOpen, CalendarCheck, LibraryBig, GraduationCap, Heart, Menu, MessagesSquare, Repeat2, Tag, UserRound } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import type { Session } from './api';
import { useUnreadMessages } from './messages';
import { RecentListings } from './catalog';
import { CatalogState, useCatalog } from './catalog-ui';

const UnreadMessages = createContext<number | undefined>(undefined);

const sections = [
  { path: '/cont', label: 'Acasă', icon: GraduationCap, end: true },
  { path: '/materiale', label: 'Catalog', icon: BookOpen },
  { path: '/discipline', label: 'Discipline', icon: LibraryBig },
  { path: '/anunturile-mele', label: 'Anunțurile mele', icon: Tag },
  { path: '/lista-de-dorinte', label: 'Lista de dorințe', icon: Heart },
  { path: '/rezervari', label: 'Rezervări', icon: CalendarCheck },
  { path: '/schimburi', label: 'Schimburi', icon: Repeat2 },
  { path: '/mesaje', label: 'Mesaje', icon: MessagesSquare },
  { path: '/profil', label: 'Profil', icon: UserRound },
];

export function StudentLayout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const unread = useUnreadMessages();
  return <div className="admin-layout student-layout">
    <aside className="admin-sidebar">
      <button className="admin-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="student-nav"
        onClick={() => setMenuOpen(value => !value)}><Menu aria-hidden="true" size={20} /> Meniu Student</button>
      <nav className="admin-nav" id="student-nav" aria-label="Navigare Student" data-open={menuOpen}>
        {sections.map(({ path, label, icon: Icon, end }) => <NavLink to={path} key={path} end={end} onClick={() => setMenuOpen(false)}>
          <Icon size={19} aria-hidden="true" />{label}
          {path === "/mesaje" && unread !== undefined && unread > 0 && <span className="state-label" aria-label={unread + " mesaje necitite"}>{unread}</span>}
        </NavLink>)}
      </nav>
    </aside>
    <div className="student-content"><UnreadMessages.Provider value={unread}>{children}</UnreadMessages.Provider></div>
  </div>;
}

export function StudentDashboard({ illustration }: { illustration: ReactNode }) {
  const reservations = useCatalog<{ items: { id: string; title: string; status: string }[]; totalActive: number; totalHandoverNotices: number }>('reservations');
  const unread = useContext(UnreadMessages);
  const exchanges = useCatalog<{ items: { id: string; give: string; receive: string; status: string }[]; totalPending: number }>('exchanges');
  const active = reservations?.data?.items.filter(item => item.status === 'ACTIVE').slice(0, 3);
  const proposals = exchanges?.data?.items.filter(item => item.status === 'PENDING').slice(0, 3);

  return <main className="stack student-dashboard-page" id="continut" tabIndex={-1}>
    <section className="editorial account-welcome account-catalog" aria-labelledby="bun-venit">
      <div className="stack">
        <h1 id="bun-venit">Acasă</h1>
        <p>Găsește materiale pentru cursuri sau oferă-le pe cele pe care nu le mai folosești.</p>
        <div className="actions">
          <Link className="button primary" to="/materiale">Explorează materialele</Link>
          <Link className="button" to="/materiale/publica" state={{ returnTo: '/cont' }}>Publică un anunț</Link>
        </div>
      </div>
      {illustration}
    </section>
    <form action="/materiale" className="card student-search">
      <label className="field">Caută în catalog<input type="search" name="q" maxLength={120} /></label>
      <div className="actions"><button type="submit">Caută</button><Link to="/discipline">Vezi disciplinele</Link></div>
    </form>
    <div className="student-summary">
      <section className="card stack">
        <h2>Rezervări active</h2>
        {reservations?.data && <strong className="summary-number">{reservations.data.totalActive}</strong>}
        {!active ? <CatalogState result={reservations} /> : active.length
          ? <ul>{active.map(item => <li key={item.id}>{item.title}</li>)}</ul>
          : <p className="muted">Nu ai rezervări active.</p>}
        {Boolean(reservations?.data?.totalHandoverNotices) && <p className="state-label">Confirmări în așteptare: {reservations?.data?.totalHandoverNotices}</p>}
        <Link to="/rezervari">Vezi rezervările</Link>
      </section>
      <section className="card stack">
        <h2>Mesaje necitite</h2>
        {unread === undefined ? <p className="muted">Numărul mesajelor este momentan indisponibil.</p> : <strong className="summary-number">{unread}</strong>}
        <Link to="/mesaje">Deschide mesajele</Link>
      </section>
      <section className="card stack">
        <h2>Propuneri de schimb</h2>
        {exchanges?.data && <strong className="summary-number">{exchanges.data.totalPending}</strong>}
        {!proposals ? <CatalogState result={exchanges} /> : proposals.length
          ? <ul>{proposals.map(item => <li key={item.id}>{item.give} → {item.receive}</li>)}</ul>
          : <p className="muted">Nu ai propuneri în așteptare.</p>}
        <Link to="/schimburi">Vezi schimburile</Link>
      </section>
    </div>
    <RecentListings />
  </main>;
}

export function StudentProfile({ session }: { session: Session }) {
  return <main className="stack" id="continut" tabIndex={-1}>
    <h1>Profilul meu</h1>
    <section className="card account-profile stack" aria-label="Datele contului Student">
      <dl><div><dt>Adresă instituțională</dt><dd>{session.email}</dd></div><div><dt>Rol</dt><dd>Student</dd></div></dl>
      <Link to="/notificari"><Bell size={17} aria-hidden="true" /> Notificări</Link>
    </section>
  </main>;
}
