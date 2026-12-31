# Trasabilitatea cerințelor UBook

| Cerință | Implementare și dovadă | Stadiu |
|---|---|---|
| P64.1 · E-mail instituțional, confirmare înainte de alegerea parolei, bcrypt, sesiune, CSRF, limitarea încercărilor | [API](../API.md), [decizii D-002, D-005, D-007](agents/DECISIONS.md), [teste de integrare](../tests/auth.integration.mjs) | Disponibil în producție, cu modul instituțional aprobat, Brevo și plafonul de 240 de trimiteri. Pilotul complet a fost confirmat de utilizatoare. |
| Rolurile Student și Administrator, permisiuni server și audit | [D-003](agents/DECISIONS.md), [API](../API.md) | Atribuire controlată și verificarea permisiunii în Hello + Login. Ecranele și acțiunile administrative P64 sunt planificate. |
| REST, validare, cookie-uri, migrări, MySQL real, Docker Compose | [C-001](agents/CONTRACTS.md), [schema](../apps/api/prisma/schema.prisma), [Compose](../compose.yaml), [CI](../.github/workflows/ci.yml) | Schema candidată depășește pragul de șase tabele. Importul datelor academice oficiale curente rămâne de completat. |
| Interfață în română, responsive, light/dark, accesibilitate | [Registru](design/registry.yaml), [interfață](../apps/web/) | Cele cinci ecrane Hello + Login. |
| CI la fiecare push, testare automată relevantă și validator | [Workflow](../.github/workflows/ci.yml) | CI pentru PR #2 a trecut cu 49 de teste (execuția 51333574385); CI pe main după integrare: [execuția 51334604555](https://github.com/BaliciAnaMa/ubook/actions/runs/51334604555). Testele P64 rămân planificate. |
| SEO/GEO · HTML public pre-randat, antet noindex și HTTP 404 | [Teste HTTP](../tests/livrare.integration.mjs) | Verificare locală pe build. |
| HTTPS stabil, deploy la merge, migrări automate, date persistente, joburi și imagini | [D-010–D-012](agents/decisions/hosting.md) | Originea oficială este `https://ubook-app.duckdns.org`, cu înregistrarea A verificată. Aplicația este online. [Prima execuție CD](https://github.com/BaliciAnaMa/ubook/actions/runs/51582476663) a trecut, inclusiv verificarea HTTPS și health cu MySQL. Înscrierea este restricționată domeniului instituțional aprobat. Imaginile OCI, migrările, persistența, backupul criptat, restaurarea și revenirea simulată între două imagini au trecut probele locale. Publicarea candidatului P64 și proba de restaurare pereche MySQL–imagini rămân de efectuat. [Ghid](DEPLOY.md). |
| Retenția datelor expirate | [D-019](agents/DECISIONS.md), [test MySQL](../tests/auth.integration.mjs), [backup](DEPLOY.md) | Curățare și rotire implementate și testate local. |
| P64.2–3 · Anunțuri, tipuri de oferte, bibliografii | [Anunțuri](../apps/api/src/listings.ts), [integrare MySQL](../tests/listings.integration.mjs) | Catalog, publicare, editare, retragere și moderare în candidat. Acoperirea bibliografiilor oficiale curente rămâne incompletă. |
| P64.4 · Lista de dorințe, job de potrivire, deduplicare și test | [API](../apps/api/src/wishlist.ts), [test MySQL](../tests/wishlist.integration.mjs) | Implementat în candidat. Testat pe MySQL, inclusiv pentru preferințe suprapuse și joburi simultane. |
| P64.5–6 · Rezervare tranzacțională, test de concurență pe MySQL, predare confirmată bilateral | [API](../apps/api/src/reservations.ts), [test MySQL](../tests/reservations.integration.mjs) | Implementat în candidat. Testate concurența, expirarea, confirmările și configurările administrative persistente pe MySQL. |
| P64.7–10 · Chat privat, evaluări după predare, raportări, discipline și cost mediu | [API](../API.md#conversații-raportări-și-evaluări), [chat](../tests/messages.integration.mjs), [evaluări](../tests/ratings.integration.mjs), [raportări](../tests/reports.integration.mjs) | Implementat în candidat. Evaluările sunt disponibile după predarea rezervărilor și după predarea integrală a schimburilor circulare. |
| Twist P64 · Cicluri de doi și trei studenți, confirmarea tuturor, refuz și teste automate | [Implementare](../apps/api/src/exchanges.ts), [test MySQL](../tests/exchanges.integration.mjs) | Implementat în candidat. Expirarea, anularea după acord și tratarea disputelor urmează D-027 și D-028. [Cercetarea](../INTERVIEW.md) fundamentează D-021 și D-022. |
| Imagini redimensionate, eliminarea EXIF și protejarea datelor personale | [Procesare](../apps/api/src/image-processing.ts), [teste](../apps/api/test/listing-images.test.ts), [stocare](DEPLOY.md#imagini-ale-anunțurilor-pe-ebs) | Implementare în candidat cu fișiere WebP și metadate tehnice în MySQL. Validarea stocării în producție este în așteptare. |
| Input uman real: cercetare cu studenții | [INTERVIEW.md](../INTERVIEW.md) | Chestionar real, 9 răspunsuri voluntare, 8 analizate pentru Inginerie. Cerința celor trei interviuri individuale necesită confirmare sau completare (Q-018). |
| Catalog după disciplină, an și specializare, anunțuri, notificări, rezervări, chat, evaluări și schimb circular | [Trasabilitatea cercetării](../INTERVIEW.md#concluzii-și-trasabilitate) | Cerințe susținute de cercetare; implementarea și testele P64 sunt planificate. Durata și exclusivitatea rezervării sunt aprobate în D-020. |
| Programă și bibliografii oficiale | [Inventar ULBS](../CURRICULUM.md), D-023 | Documentare parțială. Importul administrativ este disponibil. Catalogul de producție nu are poziții academice până la validarea planurilor și fișelor aplicabile în 2026–2027. |
| Extensibilitate și administrarea datelor academice | [Direcția catalogului](ACADEMICS.md), D-023 | Aprobat ca direcție. Modelul, importul, filtrele, pagina disciplinei și activarea sau dezactivarea auditată există în candidat. Importul administrativ și extinderea completă rămân de realizat. |
| Feedback după demonstrație și anunțuri reale | Dovezi viitoare | De colectat. |
| Predare, demonstrație și evidențe metodologice | `SUBMISSION.md`, `RESPONSE.md`, `AI_LOG.md` și video | Pentru evaluare. Utilizatoarea redactează personal jurnalul AI și răspunsul. |


## Validarea evoluției după pilot

| Cerință | Dovadă | Stadiu |
|---|---|---|
| Înscriere instituțională, plafonul de e-mail și revenirea la pilot | D-024, testele de integrare MySQL pentru înscriere | Activarea depinde de verificările de securitate și de rezerva confirmată a contului Brevo. |
| Separarea conturilor și ruta Administrator | D-025, mecanismul CLI auditat și verificarea rolului în API | În beta, contul instituțional are rolul Student, iar contul administrativ dedicat este activ și validat în browser de utilizatoare. Schimbarea de rol a revocat sesiunile instituționale vechi. |
| Tema luminoasă implicită și layout-urile | D-026, testul pentru tema la prima afișare și testele Chromium | Validare locală. Publicarea interfeței așteaptă aprobarea vizuală. |

## Evaluarea stadiului de predare

[Auditul P64](AUDIT-P64.md) detaliază cerințele, dovezile, starea producției și condițiile de închidere.
