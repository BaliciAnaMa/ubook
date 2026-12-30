import { listingId } from "./listings-input.js";
import { InvalidInput } from "./security.js";

export function ratingInput(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).length !== 2 || !Object.hasOwn(body, "reservationId") || !Object.hasOwn(body, "score")) {
    throw new InvalidInput("Trimite identificatorul rezervării și nota.");
  }
  const { reservationId, score } = body as Record<string, unknown>;
  return { reservationId: listingId(reservationId), score: validateScore(score) };
}

export function validateScore(score: unknown) {
  if (typeof score !== "number" || !Number.isInteger(score) || score < 1 || score > 5) {
    throw new InvalidInput("Nota trebuie să fie un număr întreg între 1 și 5.");
  }
  return score;
}
