import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, Pagination, useCatalog } from './catalog-ui';
import { catalogPath, type PageResult } from './catalog-api';

const states = { OPEN: 'Deschisă', RESOLVED: 'Soluționată', DISMISSED: 'Respinsă' };
const targets = { LISTING: 'Anunț', OWNER: 'Contul titularului', CHAT_PEER: 'Mesaj primit', RESERVATION: 'Predare de clarificat' };
type Report = {
  id: string;
  target: keyof typeof targets;
  reason: string;
  status: keyof typeof states;
  listing: { title: string };
  evidence: { text: string } | null;
  resolution: string | null;
  canReleaseReservation: boolean;
};

export function ReportForm({ listingId, messageId, reservationId }: { listingId: string; messageId?: string; reservationId?: string }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus(undefined);
    const data = new FormData(event.currentTarget);
    try {
      const reason = String(data.get('reason') ?? '').trim();
      const target = messageId ? 'CHAT_PEER' : data.get('target');
      if (reservationId) await catalogRequest(`reservations/${reservationId}/report`, 'POST', { reason });
      else await catalogRequest('reports', 'POST', { listingId, target, reason,
          ...(messageId ? { messageId, shareEvidence: data.get('share') === 'on' } : {}) });
      setStatus({ text: 'Raportarea a fost înregistrată.', error: false });
    } catch (issue) { setStatus({ text: errorMessage(issue), error: true }); }
    finally { setPending(false); }
  }
  return <details>
    <summary>{reservationId ? 'Raportează problema de predare' : messageId ? 'Raportează acest mesaj' : 'Raportează anunțul sau titularul'}</summary>
    <form className="stack" onSubmit={submit}>
      {messageId ? <label><input type="checkbox" name="share" required /> Sunt de acord ca administratorul să vadă mesajul selectat.</label> :
        !reservationId && <label className="field">Ce raportezi?<select name="target"><option value="LISTING">Anunțul</option><option value="OWNER">Contul titularului</option></select></label>}
      <label className="field">Motiv<textarea name="reason" maxLength={1000} required /></label>
      <div><button type="submit" disabled={pending}>Trimite raportarea</button></div>
      {status && <p role={status.error ? 'alert' : 'status'}>{status.text}</p>}
    </form>
  </details>;
}

export function AdminReports() {
  const [query, setQuery] = useSearchParams();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [resolutionStatus, setResolutionStatus] = useState('RESOLVED');
  const page = query.get('page') ?? '1';
  const status = query.get('status') ?? '';
  const result = useCatalog<PageResult<Report>>(catalogPath('admin/reports', { status, page }), version);
  async function close(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const values = new FormData(event.currentTarget);
    try {
      await catalogRequest('admin/reports/' + id, 'PATCH', { status: values.get('status'), resolution: values.get('resolution'),
        ...(values.get('releaseReservation') === 'on' ? { releaseReservation: true } : {}),
      });
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <section className="stack" aria-label="Lista raportărilor">
    <label className="field">Stare<select value={status} onChange={event => setQuery({ status: event.target.value })}>
      <option value="">Toate stările</option>{Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    {result?.data ? <>
      {result.data.items.length ? <div className="card admin-table-scroll" role="region" aria-label="Tabelul raportărilor" tabIndex={0}>
        <table className="admin-table"><thead><tr><th scope="col">Anunț</th><th scope="col">Țintă</th><th scope="col">Stare</th><th scope="col">Acțiuni</th></tr></thead>
          <tbody>{result.data.items.map(item => <tr key={item.id}>
            <th scope="row">{item.listing.title}</th><td>{targets[item.target]}</td><td><span className="state-label">{states[item.status]}</span></td>
            <td><button type="button" aria-expanded={selectedId === item.id} onClick={() => {
              setResolutionStatus('RESOLVED');
              setSelectedId(selectedId === item.id ? undefined : item.id);
            }}>Detalii</button></td>
          </tr>)}</tbody>
        </table>
      </div> : <p>Nu există raportări în această stare.</p>}
      {result.data.items.filter(item => item.id === selectedId).map(item => <section className="card stack" key={item.id} aria-label="Detaliile raportării">
        <h2>{item.listing.title}</h2>
        <p>{item.reason}</p>
        {item.evidence && <blockquote>{item.evidence.text}</blockquote>}
        {item.resolution && <p>{item.resolution}</p>}
        {item.status === 'OPEN' && <form className="stack" onSubmit={event => void close(event, item.id)}>
          <label className="field">Soluție<select name="status" value={resolutionStatus} onChange={event => setResolutionStatus(event.target.value)}><option value="RESOLVED">Soluționează</option><option value="DISMISSED">Respinge</option></select></label>
          <label className="field">Motivul soluției<input name="resolution" required maxLength={255} /></label>
          {item.canReleaseReservation && resolutionStatus === 'RESOLVED' && <label>
            <input type="checkbox" name="releaseReservation" /> Am verificat că materialul nu a fost predat. Ridică blocarea rezervării.
          </label>}
          <div><button type="submit" disabled={busy}>Salvează soluția</button></div>
        </form>}
      </section>)}
      <Pagination result={result.data} change={next => setQuery({ status, page: String(next) })} />
    </> : <CatalogState result={result} />}
  </section>;
}
