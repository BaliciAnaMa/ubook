const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailError(value: string, institutional = true) {
  const email = value.trim();
  if (!email) return institutional ? 'Introdu adresa instituțională.' : 'Introdu adresa de e-mail.';
  if (!emailPattern.test(email)) return 'Introdu o adresă validă.';
}

export function passwordError(password: string, registration: boolean) {
  if (!password) return 'Introdu parola.';
  if (new TextEncoder().encode(password).length > 72) return 'Parola poate avea cel mult 72 de octeți.';
  if (registration && [...password].length < 15) return 'Alege o parolă cu cel puțin 15 caractere.';
}

export function confirmationToken(hash: string) {
  return hash.startsWith('#') ? new URLSearchParams(hash.slice(1)).get('token') ?? '' : '';
}
