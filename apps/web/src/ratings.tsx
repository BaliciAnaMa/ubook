import { useState, type FormEvent } from 'react';
import { catalogRequest } from './api';
import { errorMessage, useCatalog } from './catalog-ui';

type RatingStatus = { canRate: boolean; givenScore: number | null };

export function ListingRating({ listingId }: { listingId: string }) {
  const result = useCatalog<{ average: number | null; count: number }>('ratings/listing/' + listingId);
  if (!result?.data?.count || result.data.average === null) return null;
  return <p>Evaluarea titularului: {new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 }).format(result.data.average)} din 5 ({result.data.count} evaluări).</p>;
}

function RatingForm({ label, submitScore }: { label: string; submitScore: (score: number) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await submitScore(Number(new FormData(event.currentTarget).get('score'))); }
    catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return <form className="stack" onSubmit={submit}>
    <label className="field">{label}<select name="score" required>
      <option value="">Alege o evaluare</option>{[1, 2, 3, 4, 5].map(score => <option key={score} value={score}>{score} din 5</option>)}
    </select></label>
    {error && <p role="alert">{error}</p>}
    <div><button type="submit" disabled={busy}>Trimite evaluarea</button></div>
  </form>;
}

export function RateParticipant({ reservationId }: { reservationId: string }) {
  const result = useCatalog<RatingStatus>('ratings/' + reservationId);
  const [saved, setSaved] = useState<RatingStatus>();
  const current = saved ?? result?.data;
  if (!current?.canRate) return current?.givenScore ? <p>Evaluarea ta: {current.givenScore} din 5.</p> : null;
  return <RatingForm label="Evaluează celălalt participant" submitScore={async score => {
    setSaved(await catalogRequest<RatingStatus>('ratings', 'POST', { reservationId, score }));
  }} />;
}

export function RateExchange({ exchangeId }: { exchangeId: string }) {
  const endpoint = 'ratings/exchange/' + exchangeId;
  const result = useCatalog<{ items: { position: number; title: string; givenScore: number | null }[] }>(endpoint);
  const [saved, setSaved] = useState<Record<number, number>>({});
  return <>{result?.data?.items.map(item => {
    const score = saved[item.position] ?? item.givenScore;
    return score ? <p key={item.position}>{item.title} · Evaluarea ta: {score} din 5.</p> :
      <RatingForm key={item.position} label={'Evaluează colegul care a oferit „' + item.title + '”'} submitScore={async value => {
        const response = await catalogRequest<{ givenScore: number }>(endpoint + '/' + item.position, 'POST', { score: value });
        setSaved(previous => ({ ...previous, [item.position]: response.givenScore }));
      }} />;
  })}</>;
}
