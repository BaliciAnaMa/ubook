import { RateParticipant } from './ratings';
import { ReportForm } from './reports';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

type Reservation = {
  id: string;
  listingId: string;
  title: string;
  role: 'OWNER' | 'BORROWER';
  status: 'ACTIVE' | 'IN_REVIEW' | 'EXPIRED' | 'CANCELLED' | 'DELIVERED';
  expiresAt: string;
  ownerConfirmed: boolean;
  borrowerConfirmed: boolean;
  noticeUnread: boolean;
  awaitingMyConfirmation: boolean;
};
const names = { ACTIVE: 'Activă', IN_REVIEW: 'Predare de clarificat', EXPIRED: 'Expirată', CANCELLED: 'Anulată', DELIVERED: 'Predat' };
const formatDate = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });

export function ReserveMaterial({ listingId }: { listingId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  async function reserve() {
    setBusy(true);
    setError('');
    try {
      await catalogRequest('reservations', 'POST', { listingId });
      navigate('/rezervari');
    } catch (issue) {
      setError(errorMessage(issue));
      setBusy(false);
    }
  }
  return <div className="stack">
    <div><button type="button" className="primary" disabled={busy} onClick={() => void reserve()}>Rezervă materialul</button></div>
    {error && <p role="alert" className="notice error">{error}</p>}
  </div>;
}

export function ReservationsPage() {
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const result = useCatalog<{ items: Reservation[] }>('reservations', version);
  async function change(id: string, action: 'confirm' | 'cancel' | 'notice') {
    setError('');
    setBusy(true);
    try {
      await catalogRequest('reservations/' + id + '/' + action, action === 'notice' ? 'PATCH' : 'POST', {});
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  const groups = [
    { title: 'Rezervări active', items: result?.data?.items.filter(item => item.status === 'ACTIVE' || item.status === 'IN_REVIEW') ?? [] },
    { title: 'Istoric', items: result?.data?.items.filter(item => item.status !== 'ACTIVE' && item.status !== 'IN_REVIEW') ?? [] },
  ];
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Rezervări</h1>
    <p>Stabiliți întâlnirea în campus. Confirmați predarea separat, după ce materialul a fost transmis.</p>
    {error && <p role="alert" className="notice error">{error}</p>}
    {result?.data ? groups.map(group => <section className="stack" key={group.title}>
      <h2>{group.title}</h2>
      {group.items.length ? <ul className="stack plain-list">{group.items.map(item => {
      const confirmed = item.role === 'OWNER' ? item.ownerConfirmed : item.borrowerConfirmed;
      return <li key={item.id} className="card stack activity-card">
        <div className="actions"><h3>{item.title}</h3><span className="state-label" data-state={item.status === 'ACTIVE' ? 'positive' : 'closed'}>{names[item.status]}</span></div>
        <p>{item.role === 'OWNER' ? 'Materialul tău' : 'Material solicitat'}</p>
        {(item.status === 'ACTIVE' || item.ownerConfirmed || item.borrowerConfirmed) && <p>
          Predare {item.ownerConfirmed ? 'confirmată' : 'în așteptare'} · Primire {item.borrowerConfirmed ? 'confirmată' : 'în așteptare'}
        </p>}
        {item.status === 'DELIVERED' && <RateParticipant reservationId={item.id} />}
        {item.status === 'IN_REVIEW' && <>
          <p>Termenul a trecut. Materialul rămâne blocat până la a doua confirmare sau până la soluționarea raportării.</p>
          {item.awaitingMyConfirmation && <button type="button" className="primary" disabled={busy} onClick={() => void change(item.id, 'confirm')}>
            {item.role === 'OWNER' ? 'Confirmă predarea' : 'Confirmă primirea'}
          </button>}
          {item.noticeUnread && <div className="actions">
            <p>Ai o confirmare de predare sau primire în așteptare.</p>
            <button type="button" disabled={busy} onClick={() => void change(item.id, 'notice')}>Marchează notificarea ca citită</button>
          </div>}
          <ReportForm listingId={item.listingId} reservationId={item.id} />
        </>}
        {item.status === 'ACTIVE' && <>
          <p>Termen: {formatDate.format(new Date(item.expiresAt))}</p>
          <p>{confirmed ? 'Ai trimis confirmarea.' : 'Confirmarea ta este în așteptare.'}</p>
          <div className="actions">
            {!confirmed && <button type="button" className="primary" disabled={busy} onClick={() => void change(item.id, 'confirm')}>{item.role === 'OWNER' ? 'Confirmă predarea' : 'Confirmă primirea'}</button>}
            {!item.ownerConfirmed && !item.borrowerConfirmed && <button type="button" disabled={busy} onClick={() => void change(item.id, 'cancel')}>Anulează rezervarea</button>}
          </div>
        </>}
      </li>;
    })}</ul> : <p className="muted">Nu ai rezervări în această secțiune.</p>}</section>) : <CatalogState result={result} />}
    <Link to="/materiale">Explorează materialele</Link>
  </main>;
}
