# Audit UBook pentru P64

Auditul separă funcționalitatea din candidatul `feat/discipline-catalog` de versiunea publică și de dovezile necesare la predare. „Completă” înseamnă că există implementare și dovadă relevantă în mediul indicat. „Parțială” marchează o acoperire incompletă sau o diferență între mediul local și producție. „Netestată” indică o probă obligatorie care lipsește. Punctajul de acoperire acordă 1 punct pentru o cerință completă, 0,5 pentru una parțială și 0 pentru una absentă sau netestată. Criteriile au ponderi egale în acest audit. Nota profesorului poate folosi alte ponderi.

## Dovezi ale rundei de verificare

- Cod verificat local în `1ed3730`, cu 15 migrări în MySQL și două rulări ale seed-ului. Seed-ul a pregătit 6 conturi, 15 anunțuri și 13 imagini. La rerulare a adăugat zero imagini.
- Au trecut 66 de teste unitare și de configurare, 27 de teste de integrare MySQL/HTTP, 5 teste Chromium și 2 teste de livrare. Au trecut verificările TypeScript, lint, build, validatorul Graffino și `git diff --check`.
- Parcursul în browser cu două conturi Student și un Administrator a acoperit publicarea cu fotografie, păstrarea intervalului de preț, conversația, raportarea și soluționarea, rezervarea, predarea bilaterală și evaluarea. S-au verificat modul luminos implicit, memorarea temei întunecate și panoul administrativ. Cu cookie comun între file, deconectarea și autentificarea cu alt rol s-au propagat. Șase endpointuri Student au răspuns 200, iar ruta de setări a refuzat accesul Student cu 403. Salvarea validă a setărilor a răspuns 200 și acțiunea a fost vizibilă în jurnal.
- Proba publică a confirmat HTTPS și health. GitHub CLI a confirmat ultimele rulări CI și CD verzi pentru `1d85ae3`. [CI main](https://github.com/BaliciAnaMa/ubook/actions/runs/52122933321) · [CD main](https://github.com/BaliciAnaMa/ubook/actions/runs/52123178957)

## P64, funcționalitate și date

| ID | Cerință | Stare | Dovadă și limită |
|---|---|---|---|
| F01 | Înscriere numai pentru adrese instituționale verificate | Completă | [Autentificare](../apps/api/src/auth.ts), [probe MySQL și HTTP](../tests/auth.integration.mjs), confirmarea pilotului Brevo și publicarea modului instituțional consemnate în [CONTEXT](../CONTEXT.md). Contul Administrator dedicat se creează separat prin CLI. |
| F02 | Publicarea, editarea și retragerea anunțurilor, cu asociere academică | Completă | [Serviciu](../apps/api/src/listings.ts), [integrare MySQL](../tests/listings.integration.mjs) și [interfață](../apps/web/src/catalog.tsx). Asocierea cere o poziție activă în plan. |
| F03 | Material, ediție când se aplică, categorie, stare, preț și tip de ofertă | Completă | [Validare](../apps/api/src/listings-input.ts) și [teste](../apps/api/test/listings.test.ts). Vânzare, schimb și oferire gratuită. Prețul este obligatoriu numai la vânzare. |
| F04 | Fotografii procesate și persistență în afara MySQL | Parțială | [Procesare și EXIF](../apps/api/test/listing-images.test.ts) și [stocare locală/EBS](DEPLOY.md#imagini-ale-anunțurilor-pe-ebs). Previzualizarea și încărcarea sunt conectate. Montarea și restaurarea EBS pentru acest candidat trebuie demonstrate. |
| F05 | Listă de dorințe, job automat, notificări fără duplicate | Completă | [Job](../apps/api/src/wishlist.ts), [test concurent și de deduplicare](../tests/wishlist.integration.mjs). Notificările de potrivire apar în aplicație. |
| F06 | Rezervare exclusivă și expirare configurabilă | Completă | [Rezervări](../apps/api/src/reservations.ts), [test MySQL cu cereri simultane](../tests/reservations.integration.mjs) și [testul configurărilor](../tests/platform-settings.integration.mjs). |
| F07 | Predare în campus și confirmare bilaterală | Completă | [Interfață](../apps/web/src/reservations.tsx) și [tranzițiile MySQL](../tests/reservations.integration.mjs). Întâlnirea se stabilește între participanți. |
| F08 | Chat privat și indicator de mesaje necitite | Completă | [Serviciu](../apps/api/src/messages.ts), [izolarea participanților și limitarea trimiterii](../tests/messages.integration.mjs). |
| F09 | Evaluări după finalizarea tranzacției | Completă | [Evaluări după rezervare](../tests/ratings.integration.mjs) și [după schimb](../tests/exchanges.integration.mjs). Nota individuală rămâne privată, iar anunțul afișează agregatul. |
| F10 | Raportare și tratarea administrativă | Completă | [Testul MySQL](../tests/reports.integration.mjs) acoperă dovada selectată, izolarea datelor și auditul soluționării. |
| F11 | Căutare, filtre, sortare, paginare și pagină pentru disciplină cu preț mediu | Completă | [Catalog](../apps/web/src/catalog.tsx), [test listing](../tests/listings.integration.mjs) și [test programă/preț](../tests/academic.integration.mjs). Media ia în calcul ofertele de vânzare active, disponibile și cu preț. |
| F12 | Cicluri de două și trei persoane, materiale concrete și acord unanim | Completă | [Testul algoritmului](../apps/api/test/exchange-cycles.test.ts), [integrarea ciclului de trei și a acordurilor concurente](../tests/exchanges.integration.mjs). |
| F13 | Refuz, expirare și căutarea unei alternative | Parțială | Refuzul, eliberarea și alternativa sunt testate. Q-019 rămâne deschisă pentru politica finală de expirare. Q-020 rămâne deschisă pentru anularea după acord și predarea parțială. |
| F14 | Facultatea, programa, durata rezervării și lungimea ciclului sunt configurabile | Completă | [Model academic](ACADEMICS.md), [setări auditate persistente](../apps/api/src/platform-settings.ts) și [test pentru efectul asupra operațiunilor noi](../tests/platform-settings.integration.mjs). |
| F15 | Programa oficială 2026–2027, cinci programe și bibliografii | Parțială | [CURRICULUM](../CURRICULUM.md) păstrează sursele, acoperirea și lipsurile. Un rând ISM de arhivă a fost importat local. Lotul oficial curent și fișele corelate lipsesc. |
| F16 | Anunțuri reale de la colegi și pilotul complet al bursei | Absentă | Seed-ul local este sintetic. Producția servește versiunea anterioară, iar colegii nu au publicat oferte reale demonstrate la acest audit. |

## Inginerie, securitate și accesibilitate

| ID | Cerință | Stare | Dovadă și limită |
|---|---|---|---|
| E01 | React, NestJS, Node 22, Prisma 7 și MySQL 8.4, cu minimum șase tabele relaționale | Completă | [Arhitectură](../README.md#arhitectură), [schemă](../apps/api/prisma/schema.prisma) și [migrări](../apps/api/prisma/migrations). |
| E02 | REST documentat cu exemple și contracte C- | Completă | [API.md](../API.md) și [registrul contractelor](agents/CONTRACTS.md). |
| E03 | Migrări versionate și seed academic repetabil | Parțială | Migrațiile locale și idempotenta sunt verificate. Lotul academic curent necesar producției lipsește. |
| E04 | Docker Compose local și separarea datelor demonstrative | Completă | [Compose](../compose.yaml), [seed-ul local](../apps/api/scripts/seed-local.mjs) și [testele limitelor de executare](../tests/seed-local.test.mjs). |
| E05 | Sesiuni, bcrypt, cookie-uri, CSRF și limitarea înscrierii/autentificării | Completă | [Auth](../apps/api/src/auth.ts), [configurație](../apps/api/src/config.ts) și [integrare înscriere](../tests/inscriere.integration.mjs). |
| E06 | Două roluri și autorizare de backend, inclusiv CLI administrativ | Completă | [Separare](../apps/api/src/auth.ts), [test de autorizare](../tests/auth.integration.mjs) și [CLI auditat și recuperare](DEPLOY.md). Confirmarea contului administrativ dedicat de operare rămâne sarcină a titularei. |
| E07 | Validarea datelor și măsuri contra SQL injection și XSS | Completă | Validare tipizată la intrări, Prisma și interogări parametrizate, plus randarea textului prin React. Verificare prin citirea codului și testele de validare și autorizare. |
| E08 | Secrete din mediu, izolare MySQL și protecția datelor personale | Completă | [Exemplu de mediu](../.env.example), [reguli Compose](../deploy/production/configuratie.test.mjs) și [testul raportărilor](../tests/reports.integration.mjs). E-mailurile utilizatorilor nu apar în catalog și chat. |
| E09 | Responsive, tastatură, română, light/dark și WCAG 2.2 AA | Parțială | [Testele Chromium](../tests/navigare.browser.mjs) verifică lățimi, focus și preferința temei. Auditul integral WCAG cu tehnologii asistive lipsește. |
| E10 | Minimum zece teste relevante și minimum patru reguli de business | Completă | Suite unitare, integrare MySQL și Chromium. Concurența, expirarea, autorizarea, deduplicarea și ciclurile sunt testate. |
| E11 | Autorizare pentru proprietar, alte conturi și roluri în taburi distincte | Completă | [Integrare anunțuri](../tests/listings.integration.mjs), [chat](../tests/messages.integration.mjs), [regresie în browser](../tests/navigare.browser.mjs). |
| E12 | Administrarea disciplinelor, moderarea, configurările și jurnalul | Completă | [Discipline](../apps/web/src/academic.tsx), [tabel anunțuri](../apps/web/src/admin-listings.tsx), [setări](../apps/web/src/admin-settings.tsx). Auditul și permisiunile sunt testate în MySQL. |
| E13 | Gestionarea generală a utilizatorilor din panoul Administrator | Parțială | Rolurile se operează auditat prin CLI. Secțiunea Utilizatori din panou nu are încă un flux complet de gestionare. |
| E14 | Review securitate, performanță și SEO/GEO pentru candidatul final | Parțială | Verificările locale, codul și documentația au fost revăzute, iar HTML-ul public este prerandat. Review-ul independent pe PR și măsurătorile de performanță ale candidatului la scară realistă rămân de făcut. |

## Producție, CI/CD și operare

| ID | Cerință | Stare | Dovadă și limită |
|---|---|---|---|
| P01 | URL stabil, HTTPS, redirecționare, health și MySQL independent de calculator | Completă | La audit endpointul `/api/health` a returnat `{"status":"ok"}`, iar HTTP a redirecționat 308 la HTTPS. [Instanța publică](https://ubook-app.duckdns.org) |
| P02 | GitHub Actions la push/PR, build, lint, migrări MySQL, ledger-lint și teste | Parțială | [Workflow-ul](../.github/workflows/ci.yml) este funcțional pentru main. Candidatul actual are probe locale, iar CI pe PR încă lipsește. [Ultima execuție main](https://github.com/BaliciAnaMa/ubook/actions/runs/52122933321) |
| P03 | Deploy la integrarea în main numai după CI verde, OIDC, SSM și digests | Parțială | [Workflow](../.github/workflows/cd.yml), ultimul deploy confirmat pentru `1d85ae3`. Runda candidatului P64 trebuie rulată după aprobarea publicării. [Ultimul CD](https://github.com/BaliciAnaMa/ubook/actions/runs/52123178957) |
| P04 | Build de producție, cookie-uri Secure, joburi și persistență | Parțială | Configurația și joburile există în cod. Joburile P64 și montarea imaginilor pe instanța live trebuie verificate pentru noua versiune. |
| P05 | Backup criptat și restaurarea unei perechi coerente MySQL–imagini, cu rollback | Netestată | Backupul și revenirea MySQL au probe anterioare. Pentru fișiere plus baza restaurată împreună, ghidul există și proba lipsește. [Procedură](DEPLOY.md#imagini-ale-anunțurilor-pe-ebs) |
| P06 | AWS Free Plan, monitorizarea cheltuielilor și alerta cerută | Parțială | CLI a confirmat planul FREE activ, creditul de 105,91 USD, un buget lunar USD 25 și două alerte ACTUAL, cu pragurile 75 și 90. Livrarea alertei la destinatar nu a fost testată. |
| P07 | Cont de evaluare pentru fiecare rol, cu acces transmis securizat | Parțială | Două roluri testabile local. Accesul de evaluare în producție necesită conturi autorizate și transmitere securizată. |

## Dovezi academice și predare

| ID | Cerință | Stare | Dovadă și limită |
|---|---|---|---|
| A01 | Input uman real și consimțământ | Completă | [INTERVIEW.md](../INTERVIEW.md) documentează nouă răspunsuri voluntare anonimizate, dintre care opt în analiza Inginerie. |
| A02 | Trei interviuri individuale cu studenți din ani diferiți | Parțială | Au răspuns studenți din anii II–IV prin chestionar cu întrebări deschise și închise. Acceptarea metodei de profesor sau completarea interviurilor rămân în Q-018. |
| A03 | Feedback real după demonstrație | Absentă | INTERVIEW.md documentează cercetarea inițială. Feedbackul de după demonstrație trebuie colectat și consemnat. |
| A04 | README, CONTEXT, INTERVIEW, CURRICULUM și trasabilitate | Completă | [README](../README.md), [CONTEXT](../CONTEXT.md), [REQUIREMENTS](REQUIREMENTS.md), plus documentele academice. Valoarea informativă a CURRICULUM este evaluată separat în F15. |
| A05 | Graffino, minimum opt decizii aprobate, contracte, întrebări și validator | Completă | [Decizii](agents/DECISIONS.md), [contracte](agents/CONTRACTS.md), [întrebări](agents/OPEN-QUESTIONS.md). Validatorul trece. Evidența checkpointului profesorului nu a fost reconstituită. |
| A06 | Cel puțin 25 de commituri autentice pe opt zile | Completă | Istoricul verificat înaintea ultimelor commituri locale avea 27 de commituri pe opt date de commit distincte. |
| A07 | AI_LOG.md cu minimum zece intrări personale | Absentă | Fișierul lipsește din istoricul verificat. Autoarea îl redactează. |
| A08 | SUBMISSION.md în formatul profesorului, cu URL, statusuri și dovezi | Absentă | Fișa finală lipsește din istoricul verificat. |
| A09 | RESPONSE.md după raportul profesorului | Absentă | Documentul se redactează după primirea raportului. |
| A10 | Video de 3–5 minute și pregătire pentru susținere | Netestată | Nu există dovadă video în audit. [API.md](../API.md) documentează complexitatea ciclurilor, iar testele dau exemple pentru rezervări și confidențialitate. |

## Scorul auditului

**Acoperire demonstrată: 33.5/47 puncte (71%).** Din 47 criterii, 27 sunt complete, 13 parțiale, 5 absente și 2 netestate. Este un indicator al stadiului de predare. Ponderea specială a criteriilor eliminatorii se reflectă în estimarea notei.

**Notă estimată pentru starea actuală: 6/10**, dacă aplicația publică funcțională și chestionarul sunt acceptate ca dovezi inițiale. Codul local acoperă majoritatea fluxurilor și are teste reale. Versiunea evaluabilă online, programa academică actuală, feedbackul și documentele de predare rămân incomplete. Conform cerințelor profesorului, lipsa unei aplicații funcționale live sau a unui input uman acceptat poate limita nota la 4. Pentru UBook există un risc concret la criteriul live, deoarece modulele P64 din candidat nu sunt încă pe site.

## Priorități de închidere

1. Obține planurile și fișele oficiale 2026–2027 pentru cele cinci programe. Validează lotul, previzualizează importul și verifică bibliografia și paginile rezultate.
2. Confirmă Q-018 cu profesorul și clarifică Q-019/Q-020. Adaugă testele politicii după aprobare, inclusiv pentru predare parțială și notificări.
3. Verifică un backup criptat pereche MySQL–imagini și o restaurare izolată. Păstrează dovada pragurilor bugetare și verifică livrarea alertei când apare o notificare reală. Configurează conturile de evaluare autorizate.
4. Deschide PR, rulează CI, efectuează review-urile distincte și publică după aprobare. Validează HTTPS, joburile, e-mailurile, persistența imaginilor și fluxurile celor două roluri în producție.
5. Obține anunțurile reale și feedbackul după demonstrație. Completează fișa de predare, jurnalul AI personal și video-ul. Folosește RESPONSE.md după primirea raportului.
6. Pentru consolidare, completează gestionarea conturilor din panoul Administrator, probează accesibilitatea cu cititor de ecran și măsoară joburile la volum realist. Revizuiește responsabil gestionarea cazurilor în care o rezervare expiră după o singură confirmare și retenția mesajelor și raportărilor.
