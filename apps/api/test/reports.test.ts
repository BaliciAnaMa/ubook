import assert from "node:assert/strict";
import { test } from "node:test";
import { reportInput, resolutionInput, reportsQuery } from "../src/reports.js";

const listingId = "55e3b8d8-c2a1-4f32-b8e7-2b23841f36ab";

test("raportarea acceptă doar o țintă contextuală și un motiv explicit", () => {
  assert.deepEqual(reportInput({ listingId, target: "OWNER", reason: "  Material deteriorat  " }),
    { listingId, target: "OWNER", reason: "Material deteriorat" });
  assert.throws(() => reportInput({ listingId, target: "OWNER", reason: "Material deteriorat", targetAccountId: "alt cont" }));
  assert.throws(() => reportInput({ listingId, target: "OWNER", reason: "   " }));
  assert.throws(() => reportInput({ listingId, target: "ADMINISTRATOR", reason: "Material deteriorat" }));
  assert.throws(() => reportInput({ listingId, target: "CHAT_PEER", reason: "Material deteriorat", messageId: listingId }));
  assert.throws(() => reportInput({ listingId, target: "OWNER", reason: "Material deteriorat", messageId: listingId, shareEvidence: true }));
  assert.deepEqual(reportInput({ listingId, target: "CHAT_PEER", reason: "Material deteriorat", messageId: listingId, shareEvidence: true }),
    { listingId, target: "CHAT_PEER", reason: "Material deteriorat", messageId: listingId });
});

test("soluționarea cere un motiv de audit și o stare finală", () => {
  assert.deepEqual(resolutionInput({ status: "DISMISSED", resolution: "  Verificat de administrator  " }),
    { status: "DISMISSED", resolution: "Verificat de administrator" });
  assert.throws(() => resolutionInput({ status: "OPEN", resolution: "Revenire" }));
  assert.throws(() => resolutionInput({ status: "RESOLVED", resolution: "a".repeat(256) }));
  assert.deepEqual(reportsQuery({ status: "OPEN", page: "2" }), { status: "OPEN", page: 2 });
  assert.throws(() => reportsQuery({ page: "-1" }));
});
