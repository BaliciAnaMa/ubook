import { RateExchange } from './ratings';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

const names = {
  PENDING: 'În așteptarea răspunsurilor', ACCEPTED: 'Acceptat', REFUSED: 'Anulat prin refuz',
  EXPIRED: 'Expirat', DELIVERED: 'Predat',
};
type Proposal = {
  id: string; status: keyof typeof names; expiresAt: string; participants: number; confirmed: number;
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
  async function choose(id: string, action: 'accept' | 'refuse' | 'sent' | 'received' | 'read') {
    setBusy(true);
    setError('');
    try {
      await catalogRequest('exchanges/' + id + '/' + action, 'POST', {});
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Schimburi circulare</h1>
    <p>UBook caută materiale pentru schimb care corespund listelor de dorințe. Fiecare participant răspunde pentru propriul material.</p>
    {error && <p role="alert">{error}</p>}
    {result?.data ? result.data.items.length ? <ul className="stack">{result.data.items.map(item => <li className="card stack" key={item.id}>
      <h2>Schimb între {item.participants} studenți</h2>
      <p>{names[item.status]}</p>
      <dl><dt>Oferi</dt><dd>{item.give}</dd><dt>Primești</dt><dd>{item.receive}</dd></dl>
      {item.status === 'PENDING' && <p>Confirmări: {item.confirmed} din {item.participants}. Termen: {term.format(new Date(item.expiresAt))}.</p>}
      {item.status === 'DELIVERED' && <RateExchange exchangeId={item.id} />}
      {item.status === 'ACCEPTED' && <p>Confirmați separat predarea și primirea materialelor, după întâlnirea în campus.</p>}
      <div className="actions">
        {item.status === 'PENDING' && !item.accepted && <button type="button" className="primary" disabled={busy} onClick={() => void choose(item.id, 'accept')}>Acceptă propunerea</button>}
        {item.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'refuse')}>Refuză propunerea</button>}
        {item.status === 'ACCEPTED' && !item.sent && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'sent')}>Am predat materialul</button>}
        {item.status === 'ACCEPTED' && !item.received && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'received')}>Am primit materialul</button>}
        {item.unread && <button type="button" disabled={busy} onClick={() => void choose(item.id, 'read')}>Marchează actualizarea ca citită</button>}
      </div>
    </li>)}</ul> : <p>Nu există propuneri pentru tine. <Link to="/lista-de-dorinte">Vezi lista de dorințe</Link></p> : <CatalogState result={result} />}
  </main>;
}
