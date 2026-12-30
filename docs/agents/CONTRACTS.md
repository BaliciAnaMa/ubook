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
- C-006 · Conversațiile private și citirea mesajelor · provided
- C-007 · Raportarea și soluționarea auditată · provided
- C-008 · Evaluarea după predarea bilaterală · provided
- C-009 · Propunerile de schimb circular · provided
- C-010 · Configurările platformei P64 · provided
- C-011 · Suspendarea și reactivarea conturilor · provided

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
- **Provider:** `apps/api/src/controller.ts` furnizează rezumatul și jurnalul paginat după verificarea sesiunii și a rolului Administrator. Jurnalul detaliat adaugă autorul și entitatea prin identificatori, plus motivul.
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
- **Provider:** `apps/api/src/reservations.ts` serializează rezervarea pe material și acceptă confirmările participanților. După termen, o confirmare unilaterală păstrează blocarea, iar participantul care mai are de confirmat primește notificare în aplicație. Raportarea și eliberarea auditată după clarificare sunt documentate în API.
- **Consumers:** `apps/web/src/reservations.tsx` și `tests/reservations.integration.mjs`.
- **Interface:** [Lista de dorințe, potriviri și rezervări](../../API.md#lista-de-dorințe-potriviri-și-rezervări).
- **Evidence:** D-020 și testul pe MySQL pentru concurență, expirare și predare bilaterală.

### C-006 · Conversațiile private și citirea mesajelor
- **Status:** approved
- **Provider:** `apps/api/src/messages.ts`.
- **Consumers:** `apps/web/src/messages.tsx` și integrarea MySQL pentru mesaje.
- **Interface:** [Conversații, raportări și evaluări](../../API.md#conversații-raportări-și-evaluări). Revizuirea beta păstrează rutele existente și adaugă căutarea, pseudonimul de conversație, previzualizarea ultimului mesaj și totalul necitit.
- **Evidence:** P64, autorizarea participanților, proba MySQL și verificarea actualizării automate în Chromium.

### C-007 · Raportarea și soluționarea auditată
- **Status:** approved
- **Provider:** `apps/api/src/reports.ts`.
- **Consumers:** `apps/web/src/reports.tsx` și `apps/web/src/admin.tsx`.
- **Interface:** [Conversații, raportări și evaluări](../../API.md#conversații-raportări-și-evaluări).
- **Evidence:** D-003 și testul MySQL pentru accesul la mesajul selectat și audit.

### C-008 · Evaluarea după predarea bilaterală
- **Status:** approved
- **Provider:** `apps/api/src/ratings.ts`.
- **Consumers:** `apps/web/src/ratings.tsx` și integrarea pentru evaluări.
- **Interface:** [Conversații, raportări și evaluări](../../API.md#conversații-raportări-și-evaluări).
- **Evidence:** Cerința P64 privind evaluarea după predare și testul pe MySQL.

### C-009 · Propunerile de schimb circular
- **Status:** approved
- **Provider:** `apps/api/src/exchanges.ts`.
- **Consumers:** `apps/web/src/exchanges.tsx` și integrarea pentru schimburi.
- **Interface:** [Schimburi circulare](../../API.md#schimburi-circulare).
- **Evidence:** D-021 și D-022. Q-019 și Q-020 tratează detaliile operaționale rămase.

### C-010 · Configurările platformei P64
- **Status:** approved
- **Provider:** `apps/api/src/platform-settings.ts` furnizează citirea și actualizarea validată, persistentă și auditată.
- **Consumers:** `apps/web/src/admin-settings.tsx`, `apps/api/src/reservations.ts`, `apps/api/src/exchanges.ts`.
- **Interface:** [Configurări administrative](../../API.md#configurări-administrative).
- **Evidence:** D-020, D-021 și aprobarea configurării din zona Administrator. Testul de integrare verifică efectul la crearea operațiunilor noi.

### C-011 · Suspendarea și reactivarea conturilor
- **Status:** approved
- **Provider:** `apps/api/src/admin-users.ts` furnizează listarea filtrată și schimbarea auditată a stării după verificarea rolului și a cererii CSRF. Modificările care afectează accesul de Administrator se serializează cu operațiile CLI.
- **Consumers:** `apps/web/src/admin-users.tsx` și `tests/admin-users.integration.mjs`.
- **Interface:** [API.md](../../API.md) consemnează răspunsurile, filtrele, protecția ultimului Administrator și revocarea sesiunilor.
- **Evidence:** D-003, D-025 și aprobarea explicită a administrării conturilor pentru beta.

## Consumed

- `apps/web/src/api.ts` și testele HTTP consumă [C-001](#c-001--api-ul-rest-hello--login).

## External
