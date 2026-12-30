import { useState, type FormEvent } from 'react';
import { catalogRequest } from './api';
import { CatalogState, errorMessage, useCatalog } from './catalog-ui';

type Settings = { reservationHours: number; exchangeConfirmationHours: number; exchangeMaxLength: 2 | 3 };

function SettingsForm({ settings }: { settings: Settings }) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error: boolean }>();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setFeedback(undefined);
    try {
      await catalogRequest<Settings>('admin/settings', 'PATCH', {
        reservationHours: Number(data.get('reservationHours')),
        exchangeConfirmationHours: Number(data.get('exchangeConfirmationHours')),
        exchangeMaxLength: Number(data.get('exchangeMaxLength')),
        reason: String(data.get('reason') ?? '').trim(),
      });
      setFeedback({ message: 'Configurările au fost salvate.', error: false });
    } catch (error: unknown) {
      setFeedback({ message: errorMessage(error), error: true });
    } finally {
      setBusy(false);
    }
  }
  const days = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 2 });
  return <form className="card admin-card stack" onSubmit={save}>
    <p>Duratele salvate: {days.format(settings.reservationHours / 24)} zile pentru rezervări și {days.format(settings.exchangeConfirmationHours / 24)} zile pentru propunerile de schimb.</p>
    <p>Valorile se aplică rezervărilor și propunerilor create după salvare. Termenele deja stabilite rămân valabile.</p>
    <label className="field">Durata rezervării (ore)
      <input type="number" name="reservationHours" min={1} max={720} step={1} defaultValue={settings.reservationHours} required />
    </label>
    <label className="field">Termen de confirmare a propunerii de schimb (ore)
      <input type="number" name="exchangeConfirmationHours" min={1} max={720} step={1} defaultValue={settings.exchangeConfirmationHours} required />
    </label>
    <label className="field">Număr maxim de participanți la un schimb circular
      <select name="exchangeMaxLength" defaultValue={settings.exchangeMaxLength}>
        <option value={2}>Doi participanți</option>
        <option value={3}>Trei participanți</option>
      </select>
    </label>
    <label className="field">Motivul modificării (obligatoriu)
      <input name="reason" required maxLength={120} />
    </label>
    {feedback && <p className={'notice ' + (feedback.error ? 'error' : 'success')} role={feedback.error ? 'alert' : 'status'}>{feedback.message}</p>}
    <div><button className="primary" type="submit" disabled={busy}>Salvează configurările</button></div>
  </form>;
}

export function AdminSettings() {
  const result = useCatalog<Settings>('admin/settings');
  return result?.data ? <SettingsForm settings={result.data} /> : <CatalogState result={result} />;
}
