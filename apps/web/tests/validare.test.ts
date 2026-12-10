import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailError, passwordError, confirmationToken } from '../src/validare.ts';

test('adresa lipsă sau incompletă primește o indicație în română', () => {
  assert.match(emailError(' ')!, /Introdu adresa/);
  assert.match(emailError('student@')!, /adresă validă/);
  assert.equal(emailError('student@exemplu.test'), undefined);
});

test('parola de înregistrare are minimum 15 caractere, nu 15 unități UTF-16', () => {
  assert.match(passwordError('😊'.repeat(14), true)!, /15 caractere/);
  assert.equal(passwordError('😊'.repeat(15), true), undefined);
});

test('limita bcrypt se verifică în octeți și se aplică și la autentificare', () => {
  assert.equal(passwordError('ă'.repeat(36), true), undefined);
  assert.match(passwordError('ă'.repeat(37), false)!, /72 de octeți/);
  assert.equal(passwordError('parolă', false), undefined);
});

test('tokenul este citit exclusiv din fragment', () => {
  assert.equal(confirmationToken('#token=ab-c_'), 'ab-c_');
  assert.equal(confirmationToken('?token=secret'), '');
  assert.equal(confirmationToken('#altceva'), '');
});
