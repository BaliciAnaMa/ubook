import assert from "node:assert/strict";
import { test } from "node:test";
import { findExchangeCycles } from "../src/exchange-cycles.js";

test("Detectează ciclurile de doi și trei studenți, cu materiale concrete și fără rotații duplicate", () => {
  const edges = [
    { from: "a", to: "b", listingId: "ab" },
    { from: "b", to: "a", listingId: "ba" },
    { from: "b", to: "c", listingId: "bc" },
    { from: "c", to: "a", listingId: "ca" },
    { from: "a", to: "b", listingId: "ab" },
    { from: "a", to: "a", listingId: "aa" },
  ];
  assert.deepEqual(findExchangeCycles(edges, 3).map(cycle => cycle.map(edge => edge.listingId)),
    [["ab", "ba"], ["ab", "bc", "ca"]]);
  assert.deepEqual(findExchangeCycles(edges, 2).map(cycle => cycle.length), [2]);
});

test("Nu propune un ciclu care folosește același material pentru două predări", () => {
  assert.deepEqual(findExchangeCycles([
    { from: "a", to: "b", listingId: "acelasi" },
    { from: "b", to: "a", listingId: "acelasi" },
  ], 3), []);
});
