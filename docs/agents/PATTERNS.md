# Tipare — UBook

<!-- graffino-agentic:begin v1 -->
> Aplică tiparele `approved`. Poți adăuga tipare `candidate`. Cere aprobarea utilizatorului pentru promovare.
<!-- graffino-agentic:end -->

## Index
- PATTERN-001 · Testarea confirmării cu o căsuță SMTP locală · candidate

---

## PATTERN-001 · Testarea confirmării cu o căsuță SMTP locală
- **Status:** candidate
- **How:** Verifică înregistrarea prin API și preia linkul din mesajul expediat către o adresă unică de test. Folosește aceeași bază relațională și aceleași migrări ca în aplicație.
- **Example:** `tests/auth.integration.mjs`, `tests/mailpit.mjs` și `tests/navigare.browser.mjs`.
