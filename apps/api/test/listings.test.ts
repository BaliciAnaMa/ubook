import assert from "node:assert/strict";
import { test } from "node:test";
import { listingInput, listingQuery } from "../src/listings-input.js";

const entryId = "d6291ca8-2b2f-4dd0-92c2-e9ea762f8e26";
const fixture = { entryId, title: "Manual", author: "", edition: "", description: "Material de studiu", condition: "GOOD", kind: "SALE", priceCents: 1290 };

test("Anunțul cere preț în bani exclusiv pentru vânzare", () => {
  assert.equal(listingInput(fixture).priceCents, 1290);
  for (const priceCents of [null, 0, -1, 1.5, "1290", 100_000_001]) {
    assert.throws(() => listingInput({ ...fixture, priceCents }));
  }
  assert.throws(() => listingInput({ ...fixture, kind: "FREE" }));
  assert.equal(listingInput({ ...fixture, kind: "EXCHANGE", priceCents: null }).priceCents, null);
  assert.equal(listingInput({ ...fixture, kind: "FREE", priceCents: null }).kind, "FREE");
});

test("Corpul anunțului nu poate impune proprietarul sau starea de moderare", () => {
  for (const extra of [{ ownerId: entryId }, { status: "ACTIVE" }, { title: " " }, { edition: "x".repeat(101) }]) {
    assert.throws(() => listingInput({ ...fixture, ...extra }));
  }
  assert.equal(listingInput({ ...fixture, title: " Manual " }).title, "Manual");
});

test("Filtrele și intervalele de paginare sunt validate strict", () => {
  assert.equal(listingQuery({ page: "2", q: " suport ", year: "4", kind: "SALE" }, false).page, 2);
  assert.equal(listingQuery({ status: "HIDDEN" }, true).status, "HIDDEN");
  for (const query of [{ page: "0" }, { page: ["1"] }, { page: "10001" }, { status: "HIDDEN" }, { year: "0" }, { sort: "altul" }]) {
    assert.throws(() => listingQuery(query, false));
  }
});

test("Categoria este validată, iar filtrul de preț folosește bani întregi", () => {
  assert.equal(listingInput({ ...fixture, category: "BOOK" }).category, "BOOK");
  assert.equal(listingInput(fixture).category, undefined);
  assert.throws(() => listingInput({ ...fixture, category: "necunoscut" }));
  assert.deepEqual([listingQuery({ minPrice: "0", maxPrice: "3500" }, false).minPrice,
    listingQuery({ minPrice: "0", maxPrice: "3500" }, false).maxPrice], [0, 3500]);
  assert.throws(() => listingQuery({ minPrice: "3500", maxPrice: "100" }, false));
  assert.throws(() => listingQuery({ minPrice: "12.5" }, false));
});
