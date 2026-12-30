import { CycleDiagram } from './cycle-diagram';
import { RateExchange } from './ratings';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

const names = {
  PENDING: 'În așteptarea răspunsurilor', ACCEPTED: 'Acceptat', REFUSED: 'Anulat prin refuz',
  EXPIRED: 'Expirat', DELIVERED: 'Predat', CANCELLED: 'Anulat prin acord', RESOLVED: 'Dispută soluționată',
};
type Proposal = {
  id: string; status: keyof typeof names; expiresAt: string; participants: number; confirmed: number;
  materials: string[]; current: number;
  cancelVotes: number; cancellationVoted: boolean; handoverStarted: boolean; inDispute: boolean;
  accepted: boolean; unread: boolean; give: string; receive: string; sent: boolean; received: boolean;
};
const term = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });

export function ExchangeAlerts() {
  const result = useCatalog<{ items: Proposal[] }>('exchanges');
  const unread = result?.data?.items.filter(item => item.unread).length ?? 0;
  if (!unread) return null;
  return <p><Link to="/schimburi">Schimburi cu actualizări: {unread}</Link></p>;
}

export function ExchangePage() {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const result = useCatalog<{ items: Proposal[] }>('exchanges', version);
  async function choose(id: string, action: 'accept' | 'refuse' | 'sent' | 'received' | 'read' | 'cancel' | 'dispute') {
    setBusy(true);
    setError('');
    try {
      await catalogRequest('exchanges/' + id + '/' + action, 'POST', {});
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  const groups = [
    { title: 'Schimburi active', items: result?.data?.items.filter(item => item.status === 'PENDING' || item.status === 'ACCEPTED') ?? [] },
    { title: 'Istoric', items: result?.data?.items.filter(item => item.status !== 'PENDING' && item.status !== 'ACCEPTED') ?? [] },
  ];
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Schimburi circulare</h1>
    <p>UBook caută materiale pentru schimb care corespund listelor de dorințe. Fiecare participant răspunde pentru propriul material.</p>
    {error && <p role="alert">{error}</p>}
    {result?.data ? groups.map(group => <section className="stack" key={group.title}>
      <h2>{group.title}</h2>
      {group.items.length ? <ul className="stack plain-list">{group.items.map(item => <li className="card stack activity-card" key={item.id}>
      <div className="actions"><h3>Schimb între {item.participants} studenți</h3>
        <span className="state-label" data-state={item.status === 'ACCEPTED' || item.status === 'DELIVERED' ? 'positive' : undefined}>{item.inDispute ? 'În clarificare' : names[item.status]}</span></div>
      <CycleDiagram count={item.participants} current={item.current} materials={item.materials} />
      <dl><dt>Oferi</dt><dd>{item.give}</dd><dt>Primești</dt><dd>{item.receive}</dd></dl>
      {item.status === 'PENDING' && <div className="stack"><progress aria-label="Confirmări" value={item.confirmed} max={item.participants} /><p>Confirmări: {item.confirmed} din {item.participants}. Termen: {term.format(new Date(item.expiresAt))}.</p></div>}
      {item.status === 'DELIVERED' && <RateExchange exchangeId={item.id} />}
      {item.status === 'ACCEPTED' && <p>{item.inDispute
        ? 'Materialele rămân blocate până la soluționarea disputei.'
        : 'Confirmați separat predarea și primirea, după întâlnirea în campus.'}</p>}
      {item.status === 'ACCEPTED' && !item.handoverStarted && item.cancelVotes > 0 &&
        <p>Acorduri pentru anulare: {item.cancelVotes} din {item.participants}.</p>}
      <div className="actions">
        {item.status === 'PENDING' && !item.accepted && <button type="button" className="primary" disabled={busy} onClick={() => void choose(item.id, 'accept')}>Acceptă propunerea</button>}
        {item.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'refuse')}>Refuză propunerea</button>}
        {item.status === 'ACCEPTED' && !item.inDispute && !item.sent && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'sent')}>Am predat materialul</button>}
        {item.status === 'ACCEPTED' && !item.inDispute && !item.received && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'received')}>Am primit materialul</button>}
        {item.status === 'ACCEPTED' && !item.handoverStarted && !item.cancellationVoted &&
          <button type="button" disabled={busy} onClick={() => void choose(item.id, 'cancel')}>Votează pentru anulare</button>}
        {item.status === 'ACCEPTED' && item.handoverStarted && !item.inDispute &&
          <button type="button" disabled={busy} onClick={() => void choose(item.id, 'dispute')}>Cere clarificare administratorului</button>}
        {item.unread && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'read')}>Marchează actualizarea ca citită</button>}
      </div>
    </li>)}</ul> : <p className="muted">Nu există schimburi în această secțiune.</p>}</section>) : <CatalogState result={result} />}
    <Link to="/lista-de-dorinte">Vezi lista de dorințe</Link>
  </main>;
}


type Dispute = { id: string; materials: { id: string; title: string; sent: boolean; received: boolean }[] };

export function AdminExchangeDisputes() {
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const result = useCatalog<{ items: Dispute[] }>('admin/exchanges/disputes', version);
  async function resolve(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    const data = new FormData(event.currentTarget);
    try {
      await catalogRequest('admin/exchanges/disputes/' + id + '/resolve', 'POST', {
        deliveredIds: data.getAll('delivered'), reason: data.get('reason'),
      });
      setVersion(value => value + 1);
      setNotice('Disputa a fost soluționată și înregistrată în jurnal.');
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <section className="stack" aria-labelledby="dispute-schimb">
    <h2 id="dispute-schimb">Dispute privind schimburile circulare</h2>
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {result?.data ? result.data.items.length ? <ul className="stack plain-list">{result.data.items.map(item => <li className="card" key={item.id}>
      <details>
        <summary>Dispută pentru {item.materials.length} materiale</summary>
        <form className="stack" onSubmit={event => void resolve(event, item.id)}>
          <fieldset className="stack"><legend>Materiale predate definitiv</legend>
            <p>Verifică situația cu participanții. Materialele pe care nu le selectezi vor fi deblocate.</p>
            {item.materials.map(material => <label key={material.id}>
              <input type="checkbox" name="delivered" value={material.id} /> {material.title}
              <small> · {material.sent ? 'predare confirmată' : 'predare neconfirmată'} · {material.received ? 'primire confirmată' : 'primire neconfirmată'}</small>
            </label>)}
          </fieldset>
          <label className="field">Motivul soluționării<input name="reason" maxLength={200} required /></label>
          <label><input type="checkbox" required /> Confirm verificarea și deblocarea materialelor neselectate.</label>
          <div><button type="submit" disabled={busy}>Soluționează disputa</button></div>
        </form>
      </details>
    </li>)}</ul> : <p className="muted">Nu există dispute în așteptare.</p> : <CatalogState result={result} />}
  </section>;
}
