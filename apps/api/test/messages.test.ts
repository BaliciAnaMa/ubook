import assert from "node:assert/strict";
import { test } from "node:test";
import { messageInput, messagesReadInput, messagePage, conversationSearch } from "../src/messages.js";

const id = "e36387d2-cdea-491a-8598-7929285ed370";

test("Mesajul păstrează diacriticele și permite numai câmpurile formularului", () => {
  assert.deepEqual(messageInput({ listingId: id, text: "  Bună!\nMai ai cartea?  " }, true), { listingId: id, text: "Bună!\nMai ai cartea?" });
  assert.throws(() => messageInput({ text: "   " }));
  assert.throws(() => messageInput({ text: "a".repeat(2001) }));
  assert.throws(() => messageInput({ text: "\u0000" }));
  assert.throws(() => messageInput({ text: "Bună", senderId: id }));
});

test("Marcarea ca citit și paginarea acceptă numai formate finite", () => {
  assert.deepEqual(messagesReadInput({ messageIds: [id, id] }), [id]);
  assert.throws(() => messagesReadInput({ messageIds: [] }));
  assert.throws(() => messagesReadInput({ messageIds: Array(31).fill(id) }));
  assert.throws(() => messagesReadInput({ messageIds: [id], readAt: new Date() }));
  assert.equal(messagePage(undefined), 1);
  assert.equal(messagePage("12"), 12);
  assert.throws(() => messagePage(["1", "2"]));
  assert.throws(() => messagePage("501"));
});

test("Căutarea în conversații acceptă expresii scurte și respinge parametrii ambigui", () => {
  assert.equal(conversationSearch(undefined), "");
  assert.equal(conversationSearch("  Material   disponibil "), "Material disponibil");
  assert.throws(() => conversationSearch(["unu", "doi"]));
  assert.throws(() => conversationSearch("a".repeat(121)));
  assert.throws(() => conversationSearch("a\u0000b"));
});
