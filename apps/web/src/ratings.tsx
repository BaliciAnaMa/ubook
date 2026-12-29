import { useState, type FormEvent } from 'react';
import { catalogRequest } from './api';
import { errorMessage, useCatalog } from './catalog-ui';

type RatingStatus = { canRate: boolean; givenScore: number | null };

export function ListingRating({ listingId }: { listingId: string }) {
  const result = useCatalog<{ average: number | null; count: number }>('ratings/listing/' + listingId);
  if (!result?.data?.count || result.data.average === null) return null;
  return <p>Evaluarea titularului: {new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 }).format(result.data.average)} din 5 ({result.data.count} evaluări).</p>;
}

export function RateParticipant({ reservationId }: { reservationId: string }) {
  const result = useCatalog<RatingStatus>('ratings/' + reservationId);
  const [saved, setSaved] = useState<RatingStatus>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = saved ?? result?.data;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const score = Number(new FormData(event.currentTarget).get('score'));
    try { setSaved(await catalogRequest<RatingStatus>('ratings', 'POST', { reservationId, score })); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  if (!current?.canRate) return current?.givenScore ? <p>Evaluarea ta: {current.givenScore} din 5.</p> : null;
  return <form className="stack" onSubmit={submit}>
    <label className="field">Evaluează celălalt participant<select name="score" required>
      <option value="">Alege o evaluare</option>{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score} din 5</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    <div><button type="submit" disabled={busy}>Trimite evaluarea</button></div>
  </form>;
}
