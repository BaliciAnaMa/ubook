import assert from "node:assert/strict";
import { test } from "node:test";
import { wishlistInput, notificationPage, wishlistId } from "../src/wishlist.js";

const entryId = "0dd14f45-af54-48a1-8a44-15b5e393c8ee";
test("Preferința păstrează cuvântul-cheie normalizat și refuză datele nevalide", () => {
  assert.deepEqual(wishlistInput({ entryId, keyword: "  Teoria   grafurilor  " }), { entryId, keyword: "teoria grafurilor" });
  assert.equal(wishlistInput({ entryId }).keyword, "");
  assert.throws(() => wishlistInput({ entryId, keyword: "a".repeat(121) }));
  assert.throws(() => wishlistInput({ entryId, ownerId: entryId }));
  assert.throws(() => wishlistId("../"));
});
test("Pagina notificărilor este finită și nu acceptă parametri ambigui", () => {
  assert.equal(notificationPage(undefined), 1);
  assert.equal(notificationPage("2"), 2);
  assert.throws(() => notificationPage(["1", "2"]));
  assert.throws(() => notificationPage("1001"));
});
