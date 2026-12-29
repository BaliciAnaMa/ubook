import assert from "node:assert/strict";
import { test } from "node:test";
import { ratingInput } from "../src/ratings-input.js";

const reservationId = "50f9a4c8-2b22-44b7-afc9-efdbabab8201";

test("Evaluarea acceptă un scor întreg între unu și cinci", () => {
  for (const score of [0, 6, 2.5, "5", NaN, null]) assert.throws(() => ratingInput({ reservationId, score }));
  assert.deepEqual(ratingInput({ reservationId, score: 1 }), { reservationId, score: 1 });
  assert.deepEqual(ratingInput({ reservationId, score: 5 }), { reservationId, score: 5 });
});

test("Evaluarea nu acceptă identități și alte câmpuri furnizate de client", () => {
  assert.throws(() => ratingInput({ reservationId, score: 4, receiverId: reservationId }));
  assert.throws(() => ratingInput({ reservationId: "necunoscut", score: 3 }));
});
