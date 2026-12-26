# Contracte — UBook

<!-- graffino-agentic:begin v1 -->
> Furnizorul consemnează contractul în `Provided`. Consumatorii îl citează în `Consumed` și indică datele folosite. Dependențele de terți intră în `External`. O modificare a contractului cere aprobare și indică fișierele consumatorilor.
<!-- graffino-agentic:end -->

## Index
- C-001 · API-ul REST Hello + Login · provided
- C-002 · Citirea autorizată a panoului administrativ · provided

---

## Provided

### C-001 · API-ul REST Hello + Login
- **Status:** approved
- **Provider:** `apps/api` furnizează operațiile de inițiere limitată per IP și adresă, confirmare, stabilirea parolei prin permisiune temporară, sesiune, autorizare și verificarea conexiunii MySQL.
- **Consumers:** `apps/web/src/api.ts` consumă autentificarea, confirmarea și sesiunea. `tests/auth.integration.mjs` verifică și sănătatea API-ului și restricțiile rolului.
- **Interface:** [API.md](../../API.md) documentează cererile, răspunsurile, codurile și protecția CSRF.
- **Evidence:** Fluxul Hello + Login aprobat și exemplele HTTP din API.md.

### C-002 · Citirea autorizată a panoului administrativ
- **Status:** approved
- **Provider:** `apps/api/src/controller.ts` furnizează rezumatul și jurnalul paginat după verificarea sesiunii și a rolului Administrator.
- **Consumers:** `apps/web/src/api.ts` și `apps/web/src/admin.tsx`.
- **Interface:** [API.md](../../API.md) documentează datele și răspunsurile de autorizare.
- **Evidence:** D-003, D-025 și aprobarea conectării incrementale a panoului.

## Consumed

- `apps/web/src/api.ts` și testele HTTP consumă [C-001](#c-001--api-ul-rest-hello--login).

## External
