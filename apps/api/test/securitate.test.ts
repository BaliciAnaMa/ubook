import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import {
  createCsrf, csrfDuration, domainAllowed, hashToken, isPasswordAllowed, normalizeEmail, verifyCsrf,
} from "../src/security.js";

test("domeniul este comparat exact după normalizarea adresei", () => {
  const valid = normalizeEmail("  Ana@STUDENT.EXEMPLU.TEST ");
  assert.equal(valid, "ana@student.exemplu.test");
  assert.ok(domainAllowed(valid, new Set(["student.exemplu.test"])));
  assert.ok(!domainAllowed("ana@student.exemplu.test.invalid", new Set(["student.exemplu.test"])));
  assert.ok(!domainAllowed("ana@sub.student.exemplu.test", new Set(["student.exemplu.test"])));
});

test("adresele incomplete sau multiple sunt respinse", () => {
  assert.throws(() => normalizeEmail("ana@coleg@exemplu.test"));
  assert.throws(() => normalizeEmail("ana student@exemplu.test"));
  assert.throws(() => normalizeEmail("ana@"));
});

test("parola folosește puncte de cod și maximum 72 de octeți UTF-8", () => {
  assert.equal(isPasswordAllowed("🙂".repeat(14)), false);
  assert.equal(isPasswordAllowed("🙂".repeat(15)), true);
  assert.equal(isPasswordAllowed("🙂".repeat(18)), true);
  assert.equal(isPasswordAllowed("🙂".repeat(19)), false);
  assert.equal(isPasswordAllowed("x".repeat(73)), false);
});

test("tokenul CSRF este legat de cookie și semnătură", () => {
  const key = "cheie-sintetica-pentru-testarea-unitara";
  const first = createCsrf(key);
  const second = createCsrf(key);
  assert.equal(verifyCsrf(first.cookie, first.token, key), true);
  assert.equal(verifyCsrf(first.cookie, second.token, key), false);
  assert.equal(verifyCsrf(first.cookie + "x", first.token, key), false);
  assert.equal(verifyCsrf(first.cookie, first.token, key + "x"), false);
  assert.equal(verifyCsrf(undefined, first.token, key), false);
});

test("hash-ul tokenului este determinist și distinct de token", () => {
  const value = "token-sintetic";
  assert.equal(hashToken(value), hashToken(value));
  assert.equal(hashToken(value).length, 64);
  assert.notEqual(hashToken(value), value);
});

test("tokenul CSRF expiră și pe server", () => {
  const key = "cheie-sintetica-pentru-testarea-unitara";
  const now = 1_800_000_000_000;
  const { token, cookie } = createCsrf(key, now);
  assert.equal(verifyCsrf(cookie, token, key, now + csrfDuration - 1), true);
  assert.equal(verifyCsrf(cookie, token, key, now + csrfDuration), false);
});

test("bcrypt folosește costul aprobat și verifică parola", async (context) => {
  const password = "parolă-sintetică-pentru-test";
  const start = performance.now();
  const hash = await bcrypt.hash(password, 10);
  context.diagnostic(`Durata hash-ului local: ${Math.round(performance.now() - start)} ms.`);
  assert.equal(bcrypt.getRounds(hash), 10);
  assert.ok(await bcrypt.compare(password, hash));
  assert.equal(await bcrypt.compare("o-parolă-diferită", hash), false);
});
