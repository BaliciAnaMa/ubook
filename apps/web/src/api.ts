export type Session = { email: string; role: 'STUDENT' | 'ADMINISTRATOR' };

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number) {
    super('Solicitarea nu a putut fi finalizată.');
    this.status = status;
  }
}

async function request<T>(path: string, payload?: object): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (payload) {
    const { token } = await request<{ token: string }>('csrf');
    headers.set('Content-Type', 'application/json');
    headers.set('X-CSRF-Token', token);
  }
  const response = await fetch('/api/auth/' + path, {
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
