export type Session = { email: string; role: 'STUDENT' | 'ADMINISTRATOR' };
export type AdminActivity = { id: string; actiune: string; data: string };
export type AdminDashboard = { utilizatori: number; activitate: AdminActivity[] };
export type AdminAuditEntry = AdminActivity & {
  actor: { id: string | null };
  entitate: { tip: 'RAPORTARE' | 'ANUNT' | 'CONFIGURARI' | 'CATALOG' | 'CONT'; id: string | null };
  motiv: string;
};
export type AdminAudit = { intrari: AdminAuditEntry[]; total: number; pagina: number; pagini: number };

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message = 'Solicitarea nu a putut fi finalizată.') {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, payload?: object, scope: 'auth' | 'admin' = 'auth'): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (payload) {
    const { token } = await request<{ token: string }>('csrf');
    headers.set('Content-Type', 'application/json');
    headers.set('X-CSRF-Token', token);
  }
  const response = await fetch('/api/' + scope + '/' + path, {
    method: payload ? 'POST' : 'GET',
    credentials: 'same-origin',
    headers,
    body: payload ? JSON.stringify(payload) : undefined
  });
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  if (response.status === 204 || response.status === 202 || (path === 'confirm' || path === 'set-password')) return undefined as T;
  return response.json();
}

export const api = {
  register: (email: string) => request('register', { email }),
  setPassword: (password: string) => request('set-password', { password }),
  login: (email: string, password: string) => request<Session>('login', { email, password }),
  session: () => request<Session>('session'),
  confirm: (token: string) => request('confirm', { token }),
  resend: (email: string) => request('resend', { email }),
  logout: () => request('logout', {})
};

export const adminApi = {
  dashboard: () => request<AdminDashboard>('dashboard', undefined, 'admin'),
  audit: (page: number, action: string) => {
    const query = new URLSearchParams({ page: String(page) });
    if (action) query.set('action', action);
    return request<AdminAudit>('jurnal?' + query.toString(), undefined, 'admin');
  },
};


export async function catalogRequest<T>(path: string, method = 'GET', payload?: FormData | object): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (method !== 'GET') {
    const { token } = await request<{ token: string }>('csrf');
    headers.set('X-CSRF-Token', token);
  }
  const form = payload instanceof FormData;
  if (payload && !form) headers.set('Content-Type', 'application/json');
  const response = await fetch('/api/' + path, {
    method, credentials: 'same-origin', headers,
    body: form ? payload : payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({})) as { message?: unknown };
    const message = typeof result.message === 'string' ? result.message : undefined;
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
