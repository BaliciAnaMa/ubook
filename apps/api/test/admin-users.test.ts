import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAdminUserChange, parseAdminUserFilters } from "../src/admin-users.js";

test("Filtrele conturilor normalizează căutarea și validează rolul, starea și pagina", () => {
  assert.deepEqual(parseAdminUserFilters({ q: "  ANA@EXEMPLU.TEST ", role: "STUDENT", status: "active", page: "2" }), {
    q: "ana@exemplu.test", role: "STUDENT", status: "active", page: 2,
  });
  for (const filters of [{ page: "0" }, { page: ["2"] }, { role: "OWNER" }, { status: "deleted" }, { q: "\n\0" }]) {
    assert.throws(() => parseAdminUserFilters(filters));
  }
});

test("Schimbarea stării cere motiv și acceptă numai operațiile administrative declarate", () => {
  assert.deepEqual(parseAdminUserChange({ action: "SUSPEND", reason: " Moderare " }), { action: "SUSPEND", reason: "Moderare" });
  for (const payload of [{ action: "DELETE", reason: "Motiv" }, { action: "REACTIVATE", reason: " " },
    { action: "SUSPEND", reason: "Motiv", role: "ADMINISTRATOR" }, { action: "SUSPEND", reason: "Motiv\nControl" }]) {
    assert.throws(() => parseAdminUserChange(payload));
  }
});
