import assert from "node:assert/strict";
import { test } from "node:test";
import { reservationStatus, reservationDurationMs } from "../src/reservation-rules.js";

test("Rezervarea durează implicit șapte zile și acceptă o durată integrală configurată", () => {
  assert.equal(reservationDurationMs(undefined), 7 * 24 * 60 * 60_000);
  assert.equal(reservationDurationMs("48"), 2 * 24 * 60 * 60_000);
  for (const value of ["0", "-1", "1.5", "25h", " 48 ", "99999999"]) {
    assert.throws(() => reservationDurationMs(value));
  }
});

test("La termenul exact, o rezervare activă expiră, fără a modifica stările terminale", () => {
  const expiresAt = new Date("2026-12-28T12:00:00Z");
  assert.equal(reservationStatus("ACTIVE", expiresAt, new Date(expiresAt.getTime() - 1)), "ACTIVE");
  assert.equal(reservationStatus("ACTIVE", expiresAt, expiresAt), "EXPIRED");
  assert.equal(reservationStatus("DELIVERED", expiresAt, expiresAt), "DELIVERED");
  assert.equal(reservationStatus("CANCELLED", expiresAt, expiresAt), "CANCELLED");
});
