import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, Pagination, useCatalog } from './catalog-ui';
import type { PageResult } from './catalog-api';

type User = { id: string; email: string; role: 'STUDENT' | 'ADMINISTRATOR'; status: 'active' | 'pending' | 'suspended'; self: boolean };

const statusLabels = {
  active: { label: 'Activ', style: 'positive' },
  pending: { label: 'Neverificat', style: 'pending' },
  suspended: { label: 'Suspendat', style: 'closed' },
};

function ConfirmAccountChange({ target, cancel, saved }: { target: User; cancel: () => void; saved: (message: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const suspend = target.status !== 'suspended';
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    if (!reason) { setError('Completează motivul.'); return; }
    setBusy(true);
    setError('');
    try {
      await catalogRequest(`admin/users/${target.id}`, 'PATCH', { action: suspend ? 'SUSPEND' : 'REACTIVATE', reason });
      dialog.current?.close();
      saved(suspend ? 'Cont suspendat. Sesiunile acestuia au fost închise.' : 'Cont reactivat. Utilizatorul se poate autentifica din nou dacă adresa este verificată.');
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
    }
  }

  function close() {
    dialog.current?.close();
    cancel();
  }

  return <dialog ref={dialog} className="card admin-confirmation" aria-labelledby="titlu-confirmare-cont" onCancel={event => {
    event.preventDefault();
    if (!busy) close();
  }}>
    <form className="stack" onSubmit={submit}>
      <h2 id="titlu-confirmare-cont">{suspend ? 'Suspendare cont' : 'Reactivare cont'}</h2>
      <p className="admin-account-address">{target.email}</p>
      {suspend && <p>Utilizatorul pierde accesul și este deconectat de pe dispozitivele sale.</p>}
      <label className="field">Motivul acțiunii<textarea name="reason" rows={3} maxLength={255} required aria-describedby="motiv-cont" /></label>
      <p id="motiv-cont" className="muted">Motivul apare în jurnal. Evită datele personale și informațiile confidențiale.</p>
      {error && <p role="alert" className="notice error">{error}</p>}
      <div className="actions">
        <button type="button" autoFocus disabled={busy} onClick={close}>Renunță</button>
        <button type="submit" className="primary" disabled={busy}>{suspend ? 'Confirmă suspendarea' : 'Confirmă reactivarea'}</button>
      </div>
    </form>
  </dialog>;
}

export function AdminUsersPage() {
  const [filters, setFilters] = useState({ q: '', role: '', status: '' });
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [target, setTarget] = useState<User>();
  const [notice, setNotice] = useState('');
  const params = new URLSearchParams({ page: String(page) });
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);
  const result = useCatalog<PageResult<User>>(`admin/users?${params}`, version);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setFilters({ q: String(values.get('q') ?? '').trim(), role: String(values.get('role') ?? ''), status: String(values.get('status') ?? '') });
    setPage(1);
  }

  function saved(message: string) {
    setTarget(undefined);
    setNotice(message);
    setVersion(value => value + 1);
  }

  return <div className="stack">
    <form className="card catalog-filters" onSubmit={filter} onReset={() => {
      setFilters({ q: '', role: '', status: '' });
      setPage(1);
    }}>
      <label className="field">Caută după e-mail<input name="q" type="search" maxLength={254} /></label>
      <label className="field">Rol<select name="role"><option value="">Toate rolurile</option><option value="STUDENT">Student</option><option value="ADMINISTRATOR">Administrator</option></select></label>
      <label className="field">Stare<select name="status"><option value="">Toate stările</option>
        {Object.entries(statusLabels).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
      </select></label>
      <div className="actions"><button type="submit" className="primary">Aplică filtrele</button><button type="reset">Resetează</button></div>
    </form>
    {notice && <p role="status" className="notice">{notice}</p>}
    {!result?.data ? <CatalogState result={result} /> : <>
      <p className="muted">Conturi găsite: {result.data.total}</p>
      {result.data.items.length ? <div className="card admin-table-scroll" role="region" aria-label="Tabelul utilizatorilor" tabIndex={0}>
        <table className="admin-table">
          <thead><tr><th scope="col">Cont</th><th scope="col">Rol</th><th scope="col">Stare</th><th scope="col">Acțiuni</th></tr></thead>
          <tbody>{result.data.items.map(item => <tr key={item.id}>
            <th scope="row" className="admin-account-address">{item.email}</th>
            <td>{item.role === 'ADMINISTRATOR' ? 'Administrator' : 'Student'}</td>
            <td><span className="state-label" data-state={statusLabels[item.status].style}>{statusLabels[item.status].label}</span></td>
            <td>{item.self ? <span className="muted">Contul tău</span> : <button type="button" onClick={() => setTarget(item)}>
              {item.status === 'suspended' ? 'Reactivează' : 'Suspendă'}
            </button>}</td>
          </tr>)}</tbody>
        </table>
      </div> : <p className="card muted">Nu există conturi care corespund filtrelor.</p>}
      <Pagination result={result.data} change={setPage} />
    </>}
    {target && <ConfirmAccountChange key={target.id} target={target} saved={saved} cancel={() => setTarget(undefined)} />}
  </div>;
}
