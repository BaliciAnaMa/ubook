import assert from "node:assert/strict";
import { test } from "node:test";
import { platformSettingsInput, platformSettingsDefaults } from "../src/platform-settings.js";

const valid = { reservationHours: 168, exchangeConfirmationHours: 24, exchangeMaxLength: 3, reason: "  Reglaj de laborator  " };

test("Configurările platformei acceptă numai întregi din intervalele aprobate și un motiv", () => {
  assert.deepEqual(platformSettingsInput(valid), { ...valid, reason: "Reglaj de laborator" });
  for (const changes of [
    { reservationHours: "168" }, { reservationHours: 0 }, { reservationHours: 721 },
    { exchangeConfirmationHours: 0.5 }, { exchangeConfirmationHours: 721 },
    { exchangeMaxLength: 1 }, { exchangeMaxLength: 4 }, { reason: "  " }, { secret: "nu se acceptă" },
  ]) assert.throws(() => platformSettingsInput({ ...valid, ...changes }), { status: 400 });
});

test("Valori implicite: șapte zile pentru rezervare, o zi pentru schimb și maximum trei participanți", () => {
  assert.deepEqual(platformSettingsDefaults({}), { reservationHours: 168, exchangeConfirmationHours: 24, exchangeMaxLength: 3 });
  assert.deepEqual(platformSettingsDefaults({ RESERVATION_HOURS: "12", EXCHANGE_CONFIRMATION_HOURS: "3", EXCHANGE_MAX_LENGTH: "2" }),
    { reservationHours: 12, exchangeConfirmationHours: 3, exchangeMaxLength: 2 });
});
