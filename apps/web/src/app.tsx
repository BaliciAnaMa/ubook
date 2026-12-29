import { ExchangePage } from './exchanges';
import { ConversationPage, Inbox } from './messages';
import { ReservationsPage } from './reservations';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Bell, BookOpen, CheckCircle, CircleAlert, Eye, EyeOff, Gift, GraduationCap, Heart, LockKeyhole, LogOut, Mail, Moon, Repeat2, ShoppingBag, Sun, Tag, UserRound } from 'lucide-react';
import { api, ApiError, type Session } from './api';
import { AdminPanel } from './admin';
import { DisciplineList, DisciplinePageView } from './academic';
import { ListingDetail, ListingEditor, ListingList, RecentListings } from './catalog';
import { NotificationsPage, WishlistPage } from './wishlist';
import { confirmationToken, emailError, passwordError } from './validare';
import campus from './assets/campus.svg';
import cycle from './assets/ciclu.svg';
import logoLight from './assets/sigla-compacta-light.svg';
import logoDark from './assets/sigla-compacta-dark.svg';
import fullLight from './assets/sigla-completa-light.svg';
import fullDark from './assets/sigla-completa-dark.svg';

const slogan = 'Cărțile circulă. Cunoașterea rămâne.';
const temporaryError = 'A apărut o problemă. Încearcă din nou.';
const mailLimit = 'Am atins limita de e-mailuri pentru moment. Revino mai târziu ca să ceri un link nou.';
const homeFor = (session: Session) => session.role === 'ADMINISTRATOR' ? '/administrare' : '/cont';
const confirmationNotice = 'Dacă adresa poate fi confirmată, vei primi un e-mail cu instrucțiuni.';

function Brand({ complete = false }: { complete?: boolean }) {
  const logo = <>
    <img className="sigla-light" src={complete ? fullLight : logoLight} width={complete ? 350 : 218} height={complete ? 84 : 64} alt="" />
    <img className="sigla-dark" src={complete ? fullDark : logoDark} width={complete ? 350 : 218} height={complete ? 84 : 64} alt="" />
  </>;
  return <Link className={complete ? 'brand brand-complete' : 'brand'} to="/" aria-label={complete ? `UBook. ${slogan}` : 'UBook, pagina principală'}>{logo}</Link>;
}

function useTheme() {
  const [theme, setTheme] = useState('light');
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  }, []);
  return { theme, toggle: () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('ubook-tema', next); } catch { /* Tema se păstrează în pagina curentă. */ }
    document.documentElement.dataset.theme = next;
    setTheme(next);
  } };
}

function Header({ session, onLogout }: { session?: Session; onLogout: () => Promise<void> }) {
  const { theme, toggle } = useTheme();
  const next = theme === 'dark' ? 'Activează tema luminoasă' : 'Activează tema întunecată';
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setLoggingOut(true);
    setError('');
    try {
      await onLogout();
    } catch {
      setError('Deconectarea nu a reușit. Încearcă din nou.');
    } finally {
      setLoggingOut(false);
    }
  }

  return <header>
    <div className="wrapper bar">
      <Brand />
      <div className="header-actions">
        {session
          ? <nav className="public-nav" aria-label="Navigare principală"><NavLink to={homeFor(session)}>{session.role === 'ADMINISTRATOR' ? 'Administrare' : 'Acasă'}</NavLink></nav>
          : <nav className="public-nav" aria-label="Navigare principală"><NavLink to="/autentificare">Autentificare</NavLink><NavLink className="button primary" to="/inregistrare">Înregistrare</NavLink></nav>}
        <button className="icon-button" type="button" aria-label={next} data-tooltip={next} onClick={toggle}>
          {theme === 'dark' ? <Sun aria-hidden="true" size={20} /> : <Moon aria-hidden="true" size={20} />}
        </button>
        {session?.role === 'STUDENT' && <NavLink className="icon-button" aria-label="Notificări" data-tooltip="Notificări" to="/notificari"><Bell aria-hidden="true" size={20} /></NavLink>}
        {session && <details className="profile-menu">
          <summary className="icon-button" aria-label="Contul meu" data-tooltip="Contul meu"><UserRound aria-hidden="true" size={20} /></summary>
          <div className="profile-popover stack">
            <Link to={session.role === 'ADMINISTRATOR' ? '/administrare/profil' : '/cont#profil'}>Contul meu</Link>
            <button type="button" onClick={logout} disabled={loggingOut}><LogOut aria-hidden="true" size={18} />{loggingOut ? 'Se deconectează…' : 'Deconectare'}</button>
            {error && <p className="error" role="alert">{error}</p>}
          </div>
        </details>}
      </div>
    </div>
  </header>;
}

function Footer({ authenticated }: { authenticated: boolean }) {
  return <footer><div className="wrapper footer-grid">
    <div><Brand complete /></div>
    <p>Proiect studențesc realizat în cadrul disciplinei Tehnologii Web II, Facultatea de Inginerie, ULBS.</p>
    <nav aria-label="Navigare în subsolul paginii"><Link to="/">Acasă</Link> · <Link to={authenticated ? "/cont" : "/autentificare"}>{authenticated ? "Contul meu" : "Autentificare"}</Link></nav>
  </div></footer>;
}

export function Home({ authenticated }: { authenticated: boolean }) {
  const offers = [
    { label: 'Cumpără', text: 'Găsește cărți și materiale de studiu la mâna a doua.', icon: ShoppingBag, kind: 'blue' },
    { label: 'Vinde', text: 'Dă mai departe ceea ce nu îți mai trebuie.', icon: Tag, kind: 'sale' },
    { label: 'Schimbă', text: 'Oferă un material în schimbul unuia de care ai nevoie.', icon: Repeat2, kind: 'gift' },
    { label: 'Oferă gratuit', text: 'Ajută un coleg să înceapă semestrul cu materialele necesare.', icon: Gift, kind: 'gift' }
  ];
  return <main className="wrapper home" id="continut" tabIndex={-1}>
    <section className="hero">
      <div className="stack">
        <p className="eyebrow">Bursa studențească de cărți și materiale de studiu</p>
        <h1>Cărțile circulă.<br />Cunoașterea rămâne.</h1>
        <p className="lede">UBook aduce la un loc studenții care caută materiale de studiu și pe cei care le pot da mai departe.</p>
        <div className="actions"><Link className="button primary" to={authenticated ? "/cont" : "/inregistrare"}>{authenticated ? "Intră în cont" : "Creează un cont"} <ArrowRight size={18} aria-hidden="true" /></Link><a className="button" href="#cum-functioneaza">Cum funcționează?</a></div>
      </div>
      <div className="art-panel"><CampusArt /></div>
    </section>
    <section className="section stack" aria-labelledby="roluri-materiale">
      <div className="stack"><h2 id="roluri-materiale">O a doua viață pentru materialele de studiu</h2><p className="muted">Cumpărarea, vânzarea, schimbul și donația vor fi disponibile într-o etapă ulterioară.</p></div>
      <div className="feature-strip">
        {offers.map(({ label, text, icon: Icon, kind }) => <div key={label} className={'stack offer-' + kind}><span className={'pictogram ' + kind}><Icon size={20} aria-hidden="true" /></span><h3>{label}</h3><p className="muted">{text}</p></div>)}
      </div>
    </section>
    <section className="editorial stack section" aria-labelledby="cum-functioneaza">
      <h2 id="cum-functioneaza">Cum funcționează?</h2>
      <ol className="steps">
        <li><strong>Folosește adresa instituțională</strong><p>Primești un link de confirmare.</p></li>
        <li><strong>Alege parola</strong><p>După confirmare îți finalizezi contul.</p></li>
        <li><strong>Intră în cont</strong><p>Autentifică-te cu adresa confirmată.</p></li>
      </ol>
    </section>
    <section className="editorial hero">
      <div className="stack"><p className="eyebrow">Concept pentru o etapă ulterioară</p><h2>Schimburi inteligente între studenți</h2><p>Doi sau trei colegi își pot transmite materialele astfel încât fiecare să primească ceea ce caută. Schimbul are loc doar dacă toți participanții sunt de acord.</p></div>
      <img className="cycle-art" src={cycle} alt="Trei studenți își transmit materialele pe rând, formând un cerc." />
    </section>
  </main>;
}

function CampusArt() {
  return <img className="campus-art" src={campus} width={560} height={390} alt="Cărți de curs și un carnet într-un circuit de schimb." />;
}

function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="wrapper auth-layout" id="continut" tabIndex={-1}>
    <aside className="auth-side stack"><CampusArt /><p className="auth-slogan">{slogan}</p><p className="muted">Materialele circulă între colegi și rămân utile de la un semestru la următorul.</p></aside>
    <section className="auth-form stack">{children}</section>
  </main>;
}

type Credentials = { email: string; password: string };

function CredentialsForm({ registration, onLogin, onRegister }: { registration: boolean; onLogin: (value: Session) => void; onRegister: (email: string) => void }) {
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Partial<Credentials>>({});
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const hasSubmitted = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    const issues = { email: emailError(email, registration), password: registration ? undefined : passwordError(password, false) };
    hasSubmitted.current = true;
    setErrors(issues);
    setError('');
    if (issues.email || issues.password) {
      form.querySelector<HTMLInputElement>(issues.email ? '#email' : '#password')?.focus();
      return;
    }
    setPending(true);
    try {
      if (registration) {
        await api.register(email);
        onRegister(email);
        navigate('/confirma-adresa');
      } else {
        const account = await api.login(email, password);
        onLogin(account);
        navigate(homeFor(account), { replace: true });
      }
    } catch (issue) {
      const status = issue instanceof ApiError ? issue.status : 0;
      if (status === 429) setError(registration ? mailLimit : 'Ai făcut prea multe încercări. Încearcă mai târziu.');
      else if (!registration && status === 401) setError('Datele de autentificare sunt incorecte sau adresa încă nu este confirmată.');
      else if (status === 400) setError(registration ? 'Folosește o adresă instituțională acceptată.' : 'Verifică datele de autentificare.');
      else setError(temporaryError);
    } finally {
      setPending(false);
    }
  }

  return <AuthLayout>
    <div className="stack">
      <h1>{registration ? 'Creează un cont' : 'Intră în cont'}</h1>
      <p className="muted">{registration ? 'Începe cu adresa oferită de universitate. Vei alege parola după confirmarea adresei.' : 'Intră în cont cu adresa asociată contului tău.'}</p>
    </div>
    <form className="stack" onSubmit={submit} noValidate aria-busy={pending}>
      <div className="field">
        <label htmlFor="email">{registration ? 'Adresă instituțională' : 'Adresă de e-mail'}</label>
        <div className="field-icon"><Mail aria-hidden="true" size={18} /><input id="email" name="email" type="email" autoComplete="username" required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} onChange={(event) => {
          if (hasSubmitted.current) setErrors({ ...errors, email: emailError(event.currentTarget.value, registration) });
        }} /></div>
        {errors.email && <small className="error" id="email-error">{errors.email}</small>}
      </div>
      {!registration && <PasswordField visible={visible} setVisible={setVisible} error={errors.password} onChange={(value) => {
        if (hasSubmitted.current) setErrors({ ...errors, password: passwordError(value, false) });
      }} />}
      {error && <p className="notice error" role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={pending}>{pending ? 'Se trimite…' : registration ? 'Trimite linkul de confirmare' : 'Autentifică-te'}</button>
    </form>
    {registration
      ? <p>Ai deja cont? <Link to="/autentificare">Autentifică-te</Link></p>
      : <><p>Nu ai cont? <Link to="/inregistrare">Creează un cont</Link></p><p><Link to="/confirma-adresa">Ai nevoie de un nou link de confirmare?</Link></p></>}
  </AuthLayout>;
}

function PasswordField({ visible, setVisible, error, onChange, setup = false }: {
  visible: boolean;
  setVisible: (next: boolean) => void;
  error?: string;
  onChange: (value: string) => void;
  setup?: boolean;
}) {
  const describedBy = [setup ? 'reguli-parola' : '', error ? 'password-error' : ''].filter(Boolean).join(' ');
  return <div className="field">
    <label htmlFor="password">Parolă</label>
    <div className="field-icon password">
      <LockKeyhole aria-hidden="true" size={18} />
      <input id="password" name="password" type={visible ? 'text' : 'password'} required autoComplete={setup ? 'new-password' : 'current-password'} aria-invalid={Boolean(error)} aria-describedby={describedBy || undefined} onChange={event => onChange(event.currentTarget.value)} />
      <button type="button" className="password-toggle" aria-label={visible ? 'Ascunde parola' : 'Afișează parola'} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff aria-hidden="true" size={19} /> : <Eye aria-hidden="true" size={19} />}
      </button>
    </div>
    {setup && <small id="reguli-parola">Cel puțin 15 caractere și cel mult 72 de octeți în UTF-8.</small>}
    {error && <small className="error" id="password-error" role="alert">{error}</small>}
  </div>;
}

function Confirmation({ previousEmail }: { previousEmail: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const token = confirmationToken(location.hash);
  const [state, setState] = useState<'waiting' | 'setup' | 'success' | 'invalid' | 'error'>(() => {
    const confirmedAt = location.state?.confirmedAt;
    if (token || typeof confirmedAt !== 'number') return 'waiting';
    return Date.now() - confirmedAt < 15 * 60_000 ? 'setup' : 'invalid';
  });
  const [visible, setVisible] = useState(false);
  const [passwordIssue, setPasswordIssue] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state !== 'waiting') heading.current?.focus();
  }, [state]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const showResend = (!token && state === 'waiting') || state === 'invalid';

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await api.confirm(token);
      setState('setup');
      navigate('/confirma-adresa', { replace: true, state: { confirmedAt: Date.now() } });
    } catch (issue) {
      if (issue instanceof ApiError && [400, 404, 410].includes(issue.status)) {
        setState('invalid');
        navigate('/confirma-adresa', { replace: true });
      } else {
        setState('error');
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get('email')).trim();
    const issue = emailError(email);
    setNotice('');
    setError(issue ?? '');
    if (issue) {
      form.querySelector('input')?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.resend(email);
      setNotice(confirmationNotice);
    } catch (issue) {
      setError(issue instanceof ApiError && issue.status === 429 ? mailLimit : temporaryError);
    } finally {
      setBusy(false);
    }
  }

  async function setPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get('password') ?? '');
    const issue = passwordError(password, true);
    setPasswordIssue(issue ?? '');
    setError('');
    if (issue) {
      form.querySelector('input')?.focus();
      return;
    }
    setBusy(true);
    try {
      await api.setPassword(password);
      setState('success');
      navigate('/confirma-adresa', { replace: true, state: null });
    } catch (issue) {
      if (issue instanceof ApiError && [400, 401, 403, 404, 410].includes(issue.status)) {
        setState('invalid');
        navigate('/confirma-adresa', { replace: true, state: null });
      } else {
        setError(temporaryError);
      }
    } finally {
      setBusy(false);
    }
  }

  const details = {
    waiting: token ? 'După confirmare poți alege parola contului tău.' : 'Deschide linkul din mesajul UBook. Dacă mesajul nu apare, verifică și dosarul Spam.',
    setup: 'Adresa este confirmată. Alege parola cu care vei intra în UBook.',
    success: 'Acum te poți autentifica cu adresa confirmată și parola aleasă.',
    invalid: 'Cere un link nou pentru a continua înscrierea.',
    error: 'Încearcă din nou folosind linkul primit.'
  };
  const title = {
    waiting: token ? 'Confirmă adresa instituțională' : 'Verifică mesajele primite',
    setup: 'Alege parola',
    success: 'Contul tău este gata',
    invalid: 'Linkul a expirat sau nu mai este valabil',
    error: 'Confirmarea a fost întreruptă'
  };
  return <main className="wrapper" id="continut" tabIndex={-1}>
    <section className="form card confirmation stack">
      <span className="pictogram gift">
        {state === 'success' ? <CheckCircle aria-hidden="true" /> : state === 'invalid' || state === 'error' ? <CircleAlert aria-hidden="true" /> : <Mail aria-hidden="true" />}
      </span>
      <ol className="confirmation-steps" aria-label="Etapele înregistrării">
        <li>1. Adresă</li><li aria-current={state === 'setup' || state === 'success' ? undefined : 'step'}>2. Confirmare</li><li aria-current={state === 'setup' || state === 'success' ? 'step' : undefined}>3. Parolă</li>
      </ol>
      <h1 ref={heading} tabIndex={-1}>{title[state]}</h1>
      <p role="status" className={state === 'success' ? 'notice success' : state === 'invalid' || state === 'error' ? 'notice error' : 'muted'}>{details[state]}</p>
      {previousEmail && state === 'waiting' && !token && <p>Dacă adresa <strong>{previousEmail}</strong> poate fi confirmată, vei primi un mesaj cu instrucțiuni.</p>}
      {!!token && (state === 'waiting' || state === 'error') && <button className="primary" type="button" disabled={busy} onClick={confirm}>{busy ? 'Se confirmă…' : state === 'error' ? 'Încearcă din nou' : 'Confirmă adresa'}</button>}
      {state === 'setup' && <form className="stack" onSubmit={setPassword} noValidate aria-busy={busy}>
        <PasswordField visible={visible} setVisible={setVisible} error={passwordIssue} onChange={value => {
          if (passwordIssue) setPasswordIssue(passwordError(value, true) ?? '');
        }} setup />
        {error && <p className="notice error" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={busy}>{busy ? 'Se creează contul…' : 'Creează contul'}</button>
      </form>}
      {showResend && <form className="stack" onSubmit={resend} noValidate aria-busy={busy}>
        <div className="field"><label htmlFor="resend-email">Adresă instituțională</label><input id="resend-email" type="email" name="email" autoComplete="username" defaultValue={previousEmail} required aria-invalid={Boolean(error)} aria-describedby={error ? 'resend-error' : undefined} /></div>
        {error && <p className="notice error" id="resend-error" role="alert">{error}</p>}
        {notice && <p className="notice success" role="status">{notice}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Se trimite…' : 'Retrimite e-mailul'}</button>
      </form>}
      {showResend && <p>Nu ai primit un mesaj nou? <Link to="/inregistrare">Reia înregistrarea</Link>.</p>}
      <Link to="/autentificare" className={state === 'success' ? 'button primary' : undefined}>Mergi la autentificare</Link>
    </section>
  </main>;
}

function Account({ session }: { session: Session | null | undefined }) {
  if (session === null) return <Navigate to="/autentificare" replace />;
  if (!session) return <main className="wrapper stack" id="continut" tabIndex={-1}><p role="status">Se verifică sesiunea…</p></main>;

  return <main className="wrapper student-dashboard student-catalog" id="continut" tabIndex={-1}>
    <section className="editorial account-welcome account-catalog" aria-labelledby="bun-venit">
      <div className="stack">
        <span className="pictogram gift"><GraduationCap aria-hidden="true" /></span>
        <h1 id="bun-venit">Acasă</h1>
        <p>Bine ai venit în UBook. Aici, cărțile și materialele de studiu circulă între colegi.</p>
        <div className="actions">
          <Link className="button primary" to="/materiale">Explorează materialele <ArrowRight aria-hidden="true" size={18} /></Link>
          <Link className="button" to="/materiale/publica">Publică un anunț</Link>
        </div>
      </div>
      <CampusArt />
    </section>

    <nav className="account-nav" aria-label="În contul meu">
      <a href="#bun-venit"><GraduationCap aria-hidden="true" size={18} /> Acasă</a>
      <Link to="/materiale"><BookOpen aria-hidden="true" size={18} /> Catalog</Link>
      <Link to="/rezervari">Rezervări</Link>
      <Link to="/schimburi">Schimburi</Link>
      <Link to="/mesaje">Mesaje</Link>
      <Link to="/discipline"><BookOpen aria-hidden="true" size={18} /> Discipline</Link>
      <Link to="/anunturile-mele"><Tag aria-hidden="true" size={18} /> Anunțurile mele</Link>
      <Link to="/lista-de-dorinte"><Heart aria-hidden="true" size={18} /> Lista de dorințe</Link>
      <a href="#profil"><UserRound aria-hidden="true" size={18} /> Profil</a>
    </nav>

    <section id="materiale" className="card stack account-next" aria-labelledby="titlu-materiale">
      <span className="pictogram blue"><BookOpen aria-hidden="true" /></span>
      <h2 id="titlu-materiale">Materiale de studiu</h2>
      <form action="/materiale" className="stack">
        <label className="field">Caută în catalog<input type="search" name="q" maxLength={120} /></label>
        <div className="actions"><button type="submit">Caută</button><Link to="/discipline">Vezi disciplinele</Link></div>
      </form>
    </section>
    <section id="profil" className="card account-profile stack" aria-labelledby="titlu-profil">
      <span className="pictogram blue"><UserRound aria-hidden="true" /></span>
      <h2 id="titlu-profil">Profilul meu</h2>
      <dl><div><dt>Adresă instituțională</dt><dd>{session.email}</dd></div><div><dt>Rol</dt><dd>{session.role === 'STUDENT' ? 'Student' : 'Administrator'}</dd></div></dl>
    </section>
    <RecentListings />
  </main>;
}

export function App() {
  const [session, setSession] = useState<Session | null>();
  const [registrationEmail, setRegistrationEmail] = useState('');
  const [sessionError, setSessionError] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const locationChanged = useRef(false);
  useEffect(() => {
    let active = true;
    api.session().then((value) => {
      if (active) setSession(value);
    }).catch((error: unknown) => {
      if (!active) return;
      if (error instanceof ApiError && error.status === 401) setSession(null);
      else setSessionError(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const titles: Record<string, string> = { '/': 'Bursa de cărți și materiale între studenți', '/inregistrare': 'Înregistrare', '/autentificare': 'Autentificare', '/confirma-adresa': 'Confirmarea adresei', '/cont': 'Contul meu', '/discipline': 'Discipline', '/materiale': 'Catalog de materiale', '/anunturile-mele': 'Anunțurile mele', '/lista-de-dorinte': 'Lista de dorințe', '/notificari': 'Notificări', '/rezervari': 'Rezervări', '/mesaje': 'Mesaje private', '/schimburi': 'Schimburi circulare' };
    document.title = 'UBook – ' + (pathname === '/administrare' || pathname.startsWith('/administrare/') ? 'Administrare' : (titles[pathname] ?? (pathname.startsWith('/mesaje/') ? 'Conversație' : pathname.startsWith('/materiale/') ? 'Anunț' : pathname.startsWith('/discipline/') ? 'Disciplină' : 'Pagină indisponibilă')));
    if (locationChanged.current) document.getElementById('continut')?.focus();
    locationChanged.current = true;
  }, [pathname]);

  async function logout() {
    await api.logout();
    setSession(null);
    navigate('/autentificare', { replace: true });
  }
  function login(value: Session) {
    setSessionError(false);
    setRegistrationEmail('');
    setSession(value);
  }

  function catalogAccess(content: ReactNode, studentOnly = false) {
    if (sessionError) return <main className="wrapper" id="continut" tabIndex={-1}><p role="alert">Sesiunea nu a putut fi verificată.</p></main>;
    if (session === null) return <Navigate to="/autentificare" replace />;
    if (!session) return <main className="wrapper" id="continut" tabIndex={-1}><p role="status">Se verifică sesiunea…</p></main>;
    if (studentOnly && session.role !== 'STUDENT') return <Navigate to="/administrare" replace />;
    return content;
  }

  return <>
    <a className="skip" href="#continut">Sari la conținut</a>
    <Header session={session ?? undefined} onLogout={logout} />
    <Routes>
      <Route path="/" element={<Home authenticated={!!session} />} />
      <Route path="/inregistrare" element={session ? <Navigate to={homeFor(session)} replace /> : <CredentialsForm registration onLogin={login} onRegister={setRegistrationEmail} key="register" />} />
      <Route path="/autentificare" element={session ? <Navigate to={homeFor(session)} replace /> : <CredentialsForm registration={false} onLogin={login} onRegister={setRegistrationEmail} key="login" />} />
      <Route path="/confirma-adresa" element={<Confirmation previousEmail={registrationEmail} />} />
      <Route path="/cont" element={sessionError
        ? <main className="wrapper stack" id="continut" tabIndex={-1}><h1>Contul meu</h1><p role="alert">Sesiunea nu a putut fi verificată.</p><div><button type="button" onClick={() => window.location.reload()}>Încearcă din nou</button></div></main>
        : session?.role === 'ADMINISTRATOR' ? <Navigate to="/administrare" replace /> : <Account session={session} />} />
      <Route path="/discipline" element={catalogAccess(<main className="wrapper stack" id="continut" tabIndex={-1}><h1>Discipline</h1><DisciplineList /></main>)} />
      <Route path="/discipline/:id" element={catalogAccess(<DisciplinePageView canSaveWish={session?.role === 'STUDENT'} />)} />
      <Route path="/materiale" element={catalogAccess(<main className="wrapper stack" id="continut" tabIndex={-1}><h1>Catalog de materiale</h1><ListingList /></main>)} />
      <Route path="/materiale/publica" element={catalogAccess(<ListingEditor />, true)} />
      <Route path="/materiale/:id" element={catalogAccess(<ListingDetail canReserve={session?.role === 'STUDENT'} />)} />
      <Route path="/materiale/:id/editare" element={catalogAccess(<ListingEditor edit />, true)} />
      <Route path="/anunturile-mele" element={catalogAccess(<main className="wrapper stack" id="continut" tabIndex={-1}><h1>Anunțurile mele</h1><ListingList view="mine" /></main>, true)} />
      <Route path="/lista-de-dorinte" element={catalogAccess(<WishlistPage />, true)} />
      <Route path="/mesaje" element={catalogAccess(<Inbox />, true)} />
      <Route path="/mesaje/:id" element={catalogAccess(<ConversationPage />, true)} />
      <Route path="/schimburi" element={catalogAccess(<ExchangePage />, true)} />
      <Route path="/rezervari" element={catalogAccess(<ReservationsPage />, true)} />
      <Route path="/notificari" element={catalogAccess(<NotificationsPage />, true)} />
      <Route path="/administrare/*" element={
        sessionError
          ? <main className="wrapper stack" id="continut" tabIndex={-1}><h1>Administrare</h1><p role="alert">Sesiunea nu a putut fi verificată.</p></main>
          : session === null
            ? <Navigate to="/autentificare" replace />
            : session === undefined
              ? <main className="wrapper stack" id="continut" tabIndex={-1}><p role="status">Se verifică sesiunea…</p></main>
              : session.role === 'ADMINISTRATOR' ? <AdminPanel session={session} /> : <Navigate to="/cont" replace />
      } />
      <Route path="*" element={<main className="wrapper stack" id="continut" tabIndex={-1}><h1>Pagina nu a fost găsită</h1><Link to="/">Mergi la pagina principală</Link></main>} />
    </Routes>
    <Footer authenticated={!!session} />
  </>;
}
