import { AdminExchangeDisputes } from './exchanges';
import { AdminSettings } from './admin-settings';
import { AdminReports } from './reports';
import { AdminUsersPage } from './admin-users';
import { useEffect, useState } from 'react';
import { Link, NavLink, useMatch } from 'react-router-dom';
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, ClipboardList, Flag, LayoutGrid, ListFilter, Menu, Settings2, Tag, UserRound, Users } from 'lucide-react';
import { adminApi, ApiError, type AdminActivity, type AdminAudit, type AdminAuditEntry, type AdminDashboard, type Session } from './api';
import { DisciplineList } from './academic';
import { ListingList } from './catalog';
import { useCatalog } from './catalog-ui';
import './admin.css';

const rootPath = '/administrare';
const sections = [
  { slug: '', title: 'Panou de administrare', short: 'Panou', icon: LayoutGrid },
  { slug: 'utilizatori', title: 'Utilizatori', short: 'Utilizatori', icon: Users },
  { slug: 'anunturi', title: 'Moderarea anunțurilor', short: 'Anunțuri', icon: Tag },
  { slug: 'raportari', title: 'Raportări', short: 'Raportări', icon: Flag },
  { slug: 'discipline', title: 'Discipline', short: 'Discipline', icon: BookOpen },
  { slug: 'configurari', title: 'Configurări', short: 'Configurări', icon: Settings2 },
  { slug: 'jurnal', title: 'Jurnalul acțiunilor', short: 'Jurnalul acțiunilor', icon: ClipboardList },
];

const actions = new Map([
  ['SOLUTIONARE_SCHIMB', 'Soluționare dispută la schimb'],
  ['ACTUALIZARE_CONFIGURARI', 'Actualizare configurări'],
  ['IMPORT_PROGRAMA', 'Import programă'],
  ['ACTIVARE_DISCIPLINA', 'Activare disciplină'],
  ['DEZACTIVARE_DISCIPLINA', 'Dezactivare disciplină'],
  ['ASCUNDERE_ANUNT', 'Ascundere anunț'],
  ['RESTABILIRE_ANUNT', 'Restabilire anunț'],
  ['SOLUTIONARE_RAPORT', 'Soluționare raportare'],
  ['RESPINGERE_RAPORT', 'Respingere raportare'],
  ['ACORDARE_ROL_ADMINISTRATOR', 'Acordare rol Administrator'],
  ['CREARE_ADMINISTRATOR', 'Creare cont Administrator'],
  ['RECUPERARE_ADMINISTRATOR', 'Recuperare acces Administrator'],
  ['REVOCARE_ROL_ADMINISTRATOR', 'Revocare rol Administrator'],
  ['SUSPENDARE_CONT', 'Suspendare cont'],
  ['REACTIVARE_CONT', 'Reactivare cont'],
]);

const entityLabels = { RAPORTARE: 'Raportare', ANUNT: 'Anunț', CONFIGURARI: 'Configurări', CATALOG: 'Catalog', CONT: 'Cont' } as const;

function sectionPath(slug: string) {
  return slug ? rootPath + '/' + slug : rootPath;
}

function requestError(error: unknown) {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    return 'Accesul administrativ nu mai este disponibil pentru această sesiune.';
  }
  return 'Datele administrative nu au putut fi încărcate.';
}

const dateTime = new Intl.DateTimeFormat('ro-RO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Bucharest',
});

function ActivityTable({ rows, detailed = false }: { rows: (AdminActivity | AdminAuditEntry)[]; detailed?: boolean }) {
  if (!rows.length) return <p className="muted">Nu există acțiuni pentru selecția curentă.</p>;

  return <div className="admin-table-scroll">
    <table className="admin-table" aria-label="Acțiuni administrative">
      <thead><tr><th scope="col">Acțiune</th>{detailed && <><th scope="col">Autor</th><th scope="col">Entitate</th><th scope="col">Motiv</th></>}<th scope="col">Data și ora</th></tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <td>{actions.get(row.actiune) ?? 'Acțiune administrativă'}</td>
        {detailed && 'actor' in row && <>
          <td title={row.actor.id ?? undefined}>{row.actor.id ? 'Administrator #' + row.actor.id.slice(0, 8) : 'Operator CLI'}</td>
          <td title={row.entitate.id ?? undefined}>{entityLabels[row.entitate.tip]}{row.entitate.id ? ' #' + row.entitate.id.slice(0, 8) : ''}</td>
          <td>{row.motiv}</td>
        </>}
        <td><time dateTime={row.data}>{dateTime.format(new Date(row.data))}</time></td>
      </tr>)}</tbody>
    </table>
  </div>;
}

function AdminOverview() {
  const catalogStats = useCatalog<{ activeListings: number; disciplines: number; pendingReports: number }>('admin/catalog-stats');
  const [data, setData] = useState<AdminDashboard>();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminApi.dashboard().then(value => { if (active) setData(value); })
      .catch((reason: unknown) => { if (active) setError(requestError(reason)); });
    return () => { active = false; };
  }, []);

  if (error) return <p className="card error" role="alert">{error}</p>;
  if (!data) return <p className="card" role="status">Se încarcă panoul de administrare…</p>;

  const stats = [
    { label: 'Utilizatori', value: new Intl.NumberFormat('ro-RO').format(data.utilizatori), icon: Users },
    { label: 'Anunțuri active', value: catalogStats?.data?.activeListings, icon: Tag },
    { label: 'Raportări în așteptare', value: catalogStats?.data?.pendingReports, icon: Flag },
    { label: 'Discipline', value: catalogStats?.data?.disciplines, icon: BookOpen },
  ];

  return <div className="stack">
    <dl className="admin-stats">
      {stats.map(({ label, value, icon: Icon }) => <div className="card admin-stat" key={label}>
        <dt><span className="admin-stat-icon"><Icon aria-hidden="true" size={19} /></span>{label}</dt>
        <dd className={value === undefined ? 'muted' : 'admin-stat-value'}>{value ?? 'Indisponibil'}</dd>
      </div>)}
    </dl>
    <div className="admin-overview-grid">
      <section className="card admin-card stack" aria-labelledby="admin-activitate">
        <div className="admin-card-heading">
          <h2 id="admin-activitate">Activitate recentă</h2>
          <Link to={sectionPath('jurnal')}>Vezi jurnalul <ArrowRight aria-hidden="true" size={16} /></Link>
        </div>
        <ActivityTable rows={data.activitate} />
      </section>
      <section className="card admin-card stack" aria-labelledby="admin-acces-rapid">
        <h2 id="admin-acces-rapid">Acces rapid</h2>
        <Link className="admin-quick-link" to={sectionPath('discipline')}><BookOpen aria-hidden="true" size={19} /> Gestionează disciplinele <ArrowRight aria-hidden="true" size={16} /></Link>
        <Link className="admin-quick-link" to={sectionPath('anunturi')}><Tag aria-hidden="true" size={19} /> Moderează anunțurile <ArrowRight aria-hidden="true" size={16} /></Link>
        <Link className="admin-quick-link" to={sectionPath('jurnal')}><ClipboardList aria-hidden="true" size={19} /> Consultă jurnalul <ArrowRight aria-hidden="true" size={16} /></Link>
        <Link className="admin-quick-link" to={sectionPath('profil')}><UserRound aria-hidden="true" size={19} /> Vezi profilul <ArrowRight aria-hidden="true" size={16} /></Link>
      </section>
    </div>
  </div>;
}

function AdminAuditPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [data, setData] = useState<AdminAudit>();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    adminApi.audit(page, action).then(value => { if (active) setData(value); })
      .catch((reason: unknown) => { if (active) setError(requestError(reason)); });
    return () => { active = false; };
  }, [page, action]);

  function resetResults() {
    setData(undefined);
    setError('');
  }

  return <section className="card admin-card stack" aria-label="Rezultatele jurnalului">
    <div className="admin-filter">
      <ListFilter aria-hidden="true" size={18} />
      <label htmlFor="actiune-admin">Tipul acțiunii</label>
      <select id="actiune-admin" value={action} onChange={event => {
        resetResults();
        setAction(event.target.value);
        setPage(1);
      }}>
        <option value="">Toate acțiunile</option>
        {[...actions].map(([code, label]) => <option value={code} key={code}>{label}</option>)}
      </select>
    </div>
    {error ? <p role="alert" className="error">{error}</p> :
      data ? <>
        <ActivityTable rows={data.intrari} detailed />
        {data.pagini > 1 && <nav className="admin-pagination" aria-label="Paginarea jurnalului">
          <button type="button" disabled={page <= 1} onClick={() => { resetResults(); setPage(page - 1); }}>
            <ChevronLeft aria-hidden="true" size={17} /> Anterioară
          </button>
          <p>Pagina {data.pagina} din {data.pagini}</p>
          <button type="button" disabled={page >= data.pagini} onClick={() => { resetResults(); setPage(page + 1); }}>
            Următoare <ChevronRight aria-hidden="true" size={17} />
          </button>
        </nav>}
      </> : <p role="status">Se încarcă jurnalul…</p>}
  </section>;
}

export function AdminPanel({ session }: { session: Session }) {
  const overview = useMatch('/administrare');
  const slug = useMatch('/administrare/:sectiune')?.params.sectiune ?? (overview ? '' : undefined);
  const section = sections.find(item => item.slug === slug);
  const profile = slug === 'profil';
  const title = profile ? 'Profil' : section?.title ?? 'Pagină indisponibilă';
  const [menuOpen, setMenuOpen] = useState(false);

  return <div className="admin-layout">
    <aside className="admin-sidebar">
      <button className="admin-menu-toggle" type="button" aria-expanded={menuOpen} aria-controls="admin-nav" onClick={() => setMenuOpen(!menuOpen)}>
        <Menu aria-hidden="true" size={20} /> Meniu administrativ
      </button>
      <nav className="admin-nav" id="admin-nav" aria-label="Navigare administrativă" data-open={menuOpen}>
        {sections.map(({ slug: path, short, icon: Icon }) => <NavLink key={path} to={sectionPath(path)} end onClick={() => setMenuOpen(false)}>
          <Icon aria-hidden="true" size={19} /> {short}
        </NavLink>)}
        <NavLink to={sectionPath('profil')} end onClick={() => setMenuOpen(false)}><UserRound aria-hidden="true" size={19} /> Profil</NavLink>
      </nav>
    </aside>

    <main className="admin-main stack" id="continut" tabIndex={-1}>
      <h1>{title}</h1>
      {profile ? <section className="card admin-card account-profile stack" aria-label="Datele contului administrativ">
        <dl><div><dt>Adresă de e-mail</dt><dd>{session.email}</dd></div><div><dt>Rol</dt><dd>Administrator</dd></div></dl>
      </section> : section?.slug === '' ? <AdminOverview /> : section?.slug === 'jurnal' ? <AdminAuditPage /> :
        section?.slug === 'utilizatori' ? <AdminUsersPage /> : section?.slug === 'configurari' ? <AdminSettings /> : section?.slug === 'raportari' ? <><AdminReports /><AdminExchangeDisputes /></> : section?.slug === 'discipline' ? <DisciplineList admin /> : section?.slug === 'anunturi' ? <ListingList view="admin" /> :
        <p className="card muted">{section ? 'Această secțiune nu este încă disponibilă.' : 'Secțiunea administrativă nu există.'}</p>}
    </main>
  </div>;
}
