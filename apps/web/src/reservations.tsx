import { RateParticipant } from './ratings';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

type Reservation = {
  id: string;
  listingId: string;
  title: string;
  role: 'OWNER' | 'BORROWER';
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'DELIVERED';
  expiresAt: string;
  ownerConfirmed: boolean;
  borrowerConfirmed: boolean;
};
const names = { ACTIVE: 'Activă', EXPIRED: 'Expirată', CANCELLED: 'Anulată', DELIVERED: 'Predat' };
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
  async function change(id: string, action: 'confirm' | 'cancel') {
    setError('');
    setBusy(true);
    try {
      await catalogRequest('reservations/' + id + '/' + action, 'POST', {});
      setVersion(value => value + 1);
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <main className="wrapper stack" id="continut" tabIndex={-1}>
    <h1>Rezervări</h1>
    <p>Stabiliți întâlnirea în campus. Confirmați predarea separat, după ce materialul a fost transmis.</p>
    {error && <p role="alert" className="notice error">{error}</p>}
    {result?.data ? result.data.items.length ? <ul className="stack">{result.data.items.map(item => {
      const confirmed = item.role === 'OWNER' ? item.ownerConfirmed : item.borrowerConfirmed;
      return <li key={item.id} className="card stack">
        <h2>{item.title}</h2>
        <p>{item.role === 'OWNER' ? 'Materialul tău' : 'Material solicitat'} · {names[item.status]}</p>
        {item.status === 'DELIVERED' && <RateParticipant reservationId={item.id} />}
        {item.status === 'ACTIVE' && <>
          <p>Termen: {formatDate.format(new Date(item.expiresAt))}</p>
          <p>{confirmed ? 'Ai confirmat predarea.' : 'Confirmarea ta este în așteptare.'}</p>
          <div className="actions">
            {!confirmed && <button type="button" className="primary" disabled={busy} onClick={() => void change(item.id, 'confirm')}>Confirmă predarea</button>}
            {!item.ownerConfirmed && !item.borrowerConfirmed && <button type="button" disabled={busy} onClick={() => void change(item.id, 'cancel')}>Anulează rezervarea</button>}
          </div>
        </>}
      </li>;
    })}</ul> : <p className="card">Nu ai rezervări. <Link to="/materiale">Explorează materialele</Link></p> : <CatalogState result={result} />}
  </main>;
}
