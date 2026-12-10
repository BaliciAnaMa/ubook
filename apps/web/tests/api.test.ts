import assert from 'node:assert/strict';
import test from 'node:test';
import { api } from '../src/api.ts';

test('înscrierea trimite numai adresa, iar parola este trimisă după confirmare', async () => {
  const calls: { url: string; body: unknown; csrf: string | null }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/csrf')) return Response.json({ token: 'csrf-test' });
    calls.push({ url, body: JSON.parse(String(init?.body)), csrf: new Headers(init?.headers).get('X-CSRF-Token') });
    return new Response(null, { status: 204 });
  };
  try {
    await api.register('student@exemplu.test');
    assert.equal(typeof api.setPassword, 'function');
    await api.confirm('token-test');
    await api.setPassword('Parolă exclusiv de test');
    assert.deepEqual(calls, [
      { url: '/api/auth/register', body: { email: 'student@exemplu.test' }, csrf: 'csrf-test' },
      { url: '/api/auth/confirm', body: { token: 'token-test' }, csrf: 'csrf-test' },
      { url: '/api/auth/set-password', body: { password: 'Parolă exclusiv de test' }, csrf: 'csrf-test' }
    ]);
  } finally {
    globalThis.fetch = original;
  }
});
