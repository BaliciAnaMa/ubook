# Contracte — UBook

<!-- graffino-agentic:begin v1 -->
> Furnizorul consemnează contractul în `Provided`. Consumatorii îl citează în `Consumed` și indică datele folosite. Dependențele de terți intră în `External`. O modificare a contractului cere aprobare și indică fișierele consumatorilor.
<!-- graffino-agentic:end -->

## Index
- C-001 · API-ul REST Hello + Login · provided
- C-002 · Citirea autorizată a panoului administrativ · provided
- C-003 · Catalogul academic, anunțurile și imaginile · provided
- C-004 · Lista de dorințe și notificările de potrivire · provided
- C-005 · Rezervarea și confirmarea predării · provided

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

### C-003 · Catalogul academic, anunțurile și imaginile
- **Status:** approved
- **Provider:** `apps/api/src/academic.ts`, `apps/api/src/listings-controller.ts` și `apps/api/src/listing-images.ts`.
- **Consumers:** `apps/web/src/academic.tsx`, `apps/web/src/catalog.tsx` și `apps/web/src/admin.tsx`.
- **Interface:** [Catalog, discipline și imagini](../../API.md#catalog-discipline-și-imagini).
- **Evidence:** D-023, modelul și stocarea aprobate, testele de integrare pentru import, acces și moderare.

### C-004 · Lista de dorințe și notificările de potrivire
- **Status:** approved
- **Provider:** `apps/api/src/wishlist.ts` furnizează lista privată și jobul de potrivire cu deduplicare pe destinatar și anunț.
- **Consumers:** `apps/web/src/wishlist.tsx` și `tests/wishlist.integration.mjs`.
- **Interface:** [Lista de dorințe, potriviri și rezervări](../../API.md#lista-de-dorințe-potriviri-și-rezervări).
- **Evidence:** P64 și verificarea concomitentă a potrivirilor pe MySQL.

### C-005 · Rezervarea și confirmarea predării
- **Status:** approved
- **Provider:** `apps/api/src/reservations.ts` serializează rezervarea pe material și acceptă confirmările participanților.
- **Consumers:** `apps/web/src/reservations.tsx` și `tests/reservations.integration.mjs`.
- **Interface:** [Lista de dorințe, potriviri și rezervări](../../API.md#lista-de-dorințe-potriviri-și-rezervări).
- **Evidence:** D-020 și testul pe MySQL pentru concurență, expirare și predare bilaterală.

## Consumed

- `apps/web/src/api.ts` și testele HTTP consumă [C-001](#c-001--api-ul-rest-hello--login).

## External
