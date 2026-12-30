import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { ApiError, catalogRequest } from './api';
import type { Listing, PageResult } from './catalog-api';
import './catalog.css';

export const offerNames = { SALE: 'Vânzare', EXCHANGE: 'Schimb', FREE: 'Gratuit' } as const;
export const categoryNames = { BOOK: 'Carte', COURSE: 'Suport de curs', LAB: 'Material de laborator', OTHER: 'Alt material' } as const;
export const conditionNames = { NEW: 'Nou', GOOD: 'Stare bună', USED: 'Folosit' } as const;
export const statusNames = { ACTIVE: 'Disponibil', WITHDRAWN: 'Retras', HIDDEN: 'Ascuns', DELIVERED: 'Predat' } as const;
const currency = new Intl.NumberFormat('ro-RO', { style: 'currency', currency: 'RON' });

export function formatPrice(cents: number) {
  return currency.format(cents / 100);
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return 'Sesiunea a expirat. Autentifică-te din nou.';
  if (error instanceof ApiError && error.status === 404) return 'Resursa nu mai este disponibilă.';
  if (error instanceof TypeError) return 'Conexiunea cu serverul a eșuat. Încearcă din nou.';
  return error instanceof Error ? error.message : 'Solicitarea nu a putut fi finalizată.';
}

export function useCatalog<T>(path: string, version = 0) {
  const [result, setResult] = useState<{ path: string; version: number; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    let current = true;
    catalogRequest<T>(path).then(data => {
      if (current) setResult({ path, version, data });
    }).catch(error => {
      if (current) setResult({ path, version, error: errorMessage(error) });
    });
    return () => { current = false; };
  }, [path, version]);
  return result?.path === path && (result.version === version || result.data !== undefined) ? result : undefined;
}

export function CatalogState({ result }: { result?: { error?: string } }) {
  return result?.error ? <p role="alert" className="notice error">{result.error}</p> : <p role="status">Se încarcă…</p>;
}

export function Pagination({ result, change }: { result: PageResult<unknown>; change: (page: number) => void }) {
  const last = result.pages ?? Math.ceil(result.total / (result.pageSize ?? 20));
  if (last < 2 && result.page === 1) return null;
  return <nav className="actions" aria-label="Paginare">
    <button type="button" disabled={result.page <= 1} onClick={() => change(result.page - 1)}>Anterior</button>
    <span>Pagina {result.page} din {Math.max(last, 1)}</span>
    <button type="button" disabled={result.page >= last} onClick={() => change(result.page + 1)}>Următoarea</button>
  </nav>;
}

export function ListingCard({ item }: { item: Listing }) {
  const { pathname, search } = useLocation();
  const state = { returnTo: pathname + search };
  function rememberPosition() {
    try { sessionStorage.setItem('ubook-catalog-position', JSON.stringify({ path: state.returnTo, top: window.scrollY })); }
    catch { /* Revenirea la listă păstrează filtrele din adresă. */ }
  }
  return <article className="card listing-card stack">
    <Link to={'/materiale/' + item.id} state={state} onClick={rememberPosition} className="listing-cover" aria-label={'Detalii pentru ' + item.title}>
      {item.images?.[0] ? <img src={item.images[0].url} alt="" loading="lazy" /> : <span className="material-placeholder" aria-hidden="true"><BookOpen /><small>{categoryNames[item.category] ?? "Material"}</small></span>}
    </Link>
    <div className="stack listing-description">
      <div className="actions"><span className={'offer-tag ' + item.kind.toLowerCase()}>{offerNames[item.kind]}</span><span className="muted">{item.reserved ? "Rezervat" : statusNames[item.status]}</span></div>
      <h3><Link to={'/materiale/' + item.id} state={state} onClick={rememberPosition}>{item.title}</Link></h3>
      {item.author && <p>{item.author}{item.edition ? ' · ' + item.edition : ''}</p>}
      <p className="muted">{item.discipline.name} · {conditionNames[item.condition]}</p>
      {item.priceCents !== null && <strong className="listing-price">{formatPrice(item.priceCents)}</strong>}
    </div>
  </article>;
}
