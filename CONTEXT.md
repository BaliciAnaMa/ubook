# CONTEXT — vocabularul UBook

<!-- graffino-agentic:begin v1 -->
> Folosește termenii aprobați în sensul definit aici. Respectă sinonimele marcate cu `Avoid`.
<!-- graffino-agentic:end -->

UBook este proiectul individual P64 pentru studenții Facultății de Inginerie, ULBS.

## Vocabular de domeniu

- **Material de studiu** — carte, îndrumar sau alt material asociat unei discipline.
- **Anunț** — ofertă de vânzare, schimb sau oferire gratuită a unui material.
- **Listă de dorințe** — materiale căutate de student pentru care poate primi notificări de potrivire.
- **Rezervare** — alocarea temporară a unui material unui student; durata implicită este de șapte zile, configurabilă (D-020).
- **Predare** — transfer fizic în campus, cu confirmarea ambilor participanți.
- **Schimb circular** — ciclu valid de schimb între doi sau trei studenți, cu acordul tuturor; confirmarea în 24 de ore și refuzul sunt reglementate în D-021 și D-022.
- **Student / Administrator** — rolurile și limitele de acces aprobate în D-003.

## Stadiu și reluarea lucrului — 24 decembrie 2026

- Hello + Login și pregătirea publicării automate, backupului criptat și retenției au fost integrate prin PR #2, merge `2df15da`. CD rămâne dezactivat.
- Cercetarea reală Google Forms este documentată în `INTERVIEW.md`, cu opt participanți de la Inginerie și un răspuns suplimentar. Q-015–Q-017 sunt confirmate în D-020–D-022. Q-019 și Q-020 tratează expirarea și anularea ulterioară. Q-018 privește acceptarea chestionarului în locul interviurilor individuale sau completarea acestora.
- Cercetarea a fost integrată prin PR #3, merge `6251cd9`. CI pe main a trecut în execuția 51570292074.
- `CURRICULUM.md` conține sursele oficiale, exemplele verificate și structura inventarului. D-023 aprobă ISM, CALC, TI, IEDM și EA pentru cohortele active I–IV din 2026–2027. Potrivirea planurilor și fișelor rămâne parțială.
- AWS Free Plan este activ, cu 89,7446 USD la 24 decembrie, expirare la 9 iunie 2027, EC2 pornit, EBS criptat și SSM online. HTTPS pe Elastic IP răspunde 200. DuckDNS răspunde NXDOMAIN. Providerul GitHub OIDC, documentul SSM dedicat și environmentul GitHub `productie` sunt de configurat după aprobare.
- Pentru publicare, următorii pași sunt rezervarea DuckDNS pe Elastic IP, verificarea expeditorului Brevo Free și păstrarea cheii în configurația protejată, apoi aprobarea configurării environmentului GitHub, OIDC și SSM și aprobarea separată a activării CD. Catalogul, anunțurile, chatul și twist-ul sunt planificate.
- Feedbackul după demonstrație, anunțurile reale și AI_LOG redactat personal rămân de completat. Nu sunt autorizate modificări de infrastructură în această etapă.

## Reluare — domeniul oficial și pregătirea CD

- Originea oficială este `https://ubook-app.duckdns.org` (D-016, Q-013). DNS răspunde cu Elastic IP-ul existent. Configurația Caddy și originea din workflow au fost actualizate în ramura `chore/domeniu-si-cd`. Verificarea publică TLS rămâne după aplicarea configurației pe server.
- GitHub environment `productie` este limitat la `main`. Providerul OIDC, rolul `UBook-Publicare` și documentul regional `UBook-Lansare`, versiunea 1, există. Variabilele de referință ale environmentului sunt configurate. Validarea federării live rămâne de efectuat. Comutatoarele CD și publicarea GHCR rămân inactive.
- AWS Free Plan este activ, cu 89,7446 USD la verificare. Alerta standard de 25 USD așteaptă destinatarul notificărilor. Agentul SSM este online, dar probele Run Command pentru inventarierea Caddy au returnat `AccessDenied`. Diagnosticarea accesului, validarea și preluarea controlată a configurației Caddy sunt următorul pas înainte de verificarea TLS.
- Brevo Free și cheia restricționată există conform utilizatoarei. Urmează verificarea expeditorului, introducerea securizată a cheii și proba controlată înainte de pilot. Detaliile și ordinea pregătirii sunt în [planul de publicare](docs/PLAN-PREGATIRE-PUBLICARE.md).

## Reluare — proba OIDC

Proba manuală din `.github/workflows/cd.yml` este limitată la `main` și environmentul `productie`. După integrare rulează `gh workflow run cd.yml --ref main` și verifică în execuția manuală `proba-oidc=success`, `imagini=skipped` și `lansare=skipped`. Cheia Brevo se introduce separat de către utilizatoare pe server. Activarea lansării nu face parte din probă.

## Reluare — rezultat probă OIDC și Brevo

- PR #7 a fost integrat prin `deadc3f`. Proba OIDC manuală [51581604986](https://github.com/BaliciAnaMa/ubook/actions/runs/51581604986) a asumat rolul UBook-Publicare și a verificat AWS Free activ. Joburile de imagini și lansare au fost omise de execuția manuală.
- Cheia Brevo este prezentă în fișierul protejat root 0600. Proba tranzacțională a răspuns HTTP 401, cheie respinsă, fără expediere. Următorul pas: verifică sau înlocuiește cheia din același cont cu expeditorul verificat, apoi repetă proba. Transportul și înscrierea publică rămân dezactivate. Acest rezultat inițial a fost depășit de proba cu cheia înlocuită descrisă mai jos. Pentru fluxul complet este necesară o adresă instituțională controlată, introdusă numai în allowlist.


## Reluare — prima lansare live

- Prima lansare automată [51582476663](https://github.com/BaliciAnaMa/ubook/actions/runs/51582476663) a trecut după [CI 51581601944](https://github.com/BaliciAnaMa/ubook/actions/runs/51581601944) și proba [OIDC 51581604986](https://github.com/BaliciAnaMa/ubook/actions/runs/51581604986).
- React, Caddy, NestJS și MySQL sunt disponibile prin originea oficială. Health a răspuns 200 cu status ok. Au trecut testele HTTP pentru pre-randare, canonical, noindex și 404, redirecționarea IP și refuzul autentificării neautorizate. Transportul e-mail este dezactivat, iar allowlist-ul este gol.
- Brevo a acceptat o probă la expeditorul verificat după înlocuirea cheii. Urmează confirmarea primirii și verificarea absenței informațiilor personale nedorite în mesaj. Numai după aceste verificări și introducerea unei adrese instituționale controlate se activează transportul pentru pilot și se verifică fluxul complet de cont.

## Reluare — pilotul de autentificare

- [PR #8](https://github.com/BaliciAnaMa/ubook/pull/8) a fost integrat prin `06598e7`, după CI verde la push și pe PR. Configurația live rămâne sub CD.
- Utilizatoarea a confirmat că mesajul de probă Brevo a sosit și nu afișează informații personale nedorite. Pilotul permite exact o adresă instituțională controlată, introdusă fără ecou direct în configurația protejată a serverului. După aplicarea configurației în API, testul complet cere participarea utilizatoarei pentru deschiderea linkului și alegerea parolei în browser. Înregistrarea publică rămâne închisă.

## Reluare — 26 decembrie 2026

- Utilizatoarea a confirmat salvarea adresei pilot direct pe EC2. Comanda din 24 decembrie s-a oprit înainte de actualizarea API. La reluare, SSM a întors `AccessDenied` înainte să execute diagnosticul. Urmează reautentificarea profilului `ubook-proiect`, verificarea flagurilor fără afișarea valorilor și preluarea configurației de către API dacă este necesară. Înscrierea publică rămâne închisă.
- După validarea manuală a autentificării, prima etapă de interfață va propune fundația comună, navigare și pagini principale distincte pentru Student și Administrator, pe baza D-003, D-009, D-015 și a registrului de design. Direcția vizuală și mockup-urile administrative se aprobă înaintea implementării. Autorizația pe server rămâne obligatorie.

## Reluare — diagnostic pilot și temă

- După reautentificare, SSM a executat diagnosticul pe EC2. În fișierul protejat există o singură intrare de allowlist, dar valoarea este goală. Transportul este dezactivat atât în fișier, cât și în API. Cheia este prezentă. Pentru test, utilizatoarea reintroduce adresa prin prompt ascuns pe instanța care are Elastic IP-ul 56.228.150.245. Apoi reaplică doar serviciul API și verifică transportul și cardinalitatea listei fără afișarea valorilor.
- Direcția vizuală pentru cele două zone a fost aprobată. Prima accesare trebuie să folosească Light Mode indiferent de preferința sistemului. Reutilizează cheia localStorage `ubook-tema` și aplică alegerea validă înainte de afișare, pentru paginile publice, autentificare, Student și Administrator. Păstrează comutatorul accesibil soare/lună. Implementarea urmează după validarea pilotului.

## Reluare — persistența configurației pilot

- Pe 26 decembrie, metadatele arată că fișierul root 0600 `/etc/ubook/productie.env` de pe volumul de sistem a fost creat și modificat ultima dată pe 24 decembrie, înaintea lansării active. Configurația Compose atașată API-ului indică acest fișier, iar valorile neconfidențiale verificate coincid: pilot gol și transport dezactivat. Amprentele scripturilor de pe EC2 coincid cu Git. Workflow-ul și scripturile de lansare și revenire citesc fișierul, iar manifestele lor conțin digesturi. Nu s-a putut confirma unde a fost afișată confirmarea manuală anterioară.
- Pe EC2 a fost instalată comanda protejată `sudo /opt/ubook/productie/configureaza-pilot.sh`. Ea cere o singură adresă prin prompt ascuns, actualizează atomic fișierul sub blocarea folosită de deploy, actualizează numai API-ul și confirmă setările efective în container. La eșec restaurează configurația anterioară. Configurația rămâne pe volumul persistent de sistem, iar deploy-urile o citesc. Următorul pas este introducerea unică a adresei și confirmarea fluxului în browser.

## Reluare — autentificare validată și fundație vizuală

- Utilizatoarea a confirmat validarea completă a pilotului în browser: înscriere, e-mail, confirmare, parolă, autentificare și deconectare.
- Ramura `feat/fundatie-vizuala` aplică Light Mode înainte de prima afișare, păstrează alegerea manuală și actualizează zona Student. Panoul Administrator are [o machetă pentru aprobare](docs/design/mocks/revizuire/administrare.html), fără rute sau operațiuni noi în aplicație.
- Utilizatoarea a aprobat deschiderea instituțională condiționată de verificările de securitate, strict pentru domeniul aprobat, cu rol Student implicit și contul pilot promovat prin mecanismul auditat. Deschiderea necesită o schimbare explicită a politicii de pilot din configurația API. Limitele curente per IP/per adresă nu asigură un plafon global de expediere.
- Propunere tehnică înainte de lansare: mod de înscriere explicit, cu pilot drept implicit și revenire prin configurație protejată, plafon tranzacțional comun pentru înscriere și retrimitere, verificarea originii și domeniului exact, teste pe MySQL pentru cote concurente, tokenuri, duplicate, roluri și revenire. Protejarea fiecărei operațiuni administrative se aplică pe server înainte de implementarea paginilor aprobate.
- Promovarea contului verificat din pilot la Administrator a fost aplicată și confirmată în MySQL prin mecanismul CLI existent. Acțiunea este în jurnal, iar sesiunile anterioare ale contului au fost revocate. Înscrierea rămâne în modul pilot până la implementarea și verificarea deschiderii instituționale.

## Reluare — candidatul post-pilot

- Pe ramura `feat/fundatie-vizuala` sunt pregătite layout-urile, tema implicită, panoul Administrator și jurnalul autorizat în NestJS. Conținutul indisponibil este marcat. Capturile cu date sintetice sunt în `/tmp/ubook-previzualizari`. Înainte de integrarea interfeței se cere aprobarea vizuală.
- D-024–D-026 consemnează înscrierea, separarea rolurilor și tema. C-002 documentează citirile administrative. Migrarea cotei și testele pe MySQL real sunt separate de lansare. Confirmă utilizarea contului Brevo și rezerva necesară. Configurația production rămâne pilot până la publicarea și activarea controlată a modului instituțional.
- Noul Administrator trebuie creat prin CLI-ul protejat după publicarea versiunii care îl include. Contul pilot își păstrează rolul până la autentificarea administratorului dedicat și confirmarea explicită a utilizatoarei.
- Verificări trecute: 36 teste unitare/de configurare și politică, 16 integrare autentificare și administrare, două probe dedicate de concurență pe MySQL, plus Chromium pentru separarea rolurilor și tastatură. Lint, build și validator Graffino verzi. Capturile dosarului local folosesc exclusiv exemple etichetate. Nu s-a efectuat merge sau deploy în această etapă.

## Reluare — candidat salvat la limita sesiunii

- Utilizatoarea a confirmat că Brevo este folosit exclusiv de UBook și a aprobat plafonul de 240 de trimiteri în orice interval de 24 de ore. Producția rămâne în pilot. Nu s-a pornit publish, merge sau deploy pentru acest candidat.
- Candidatul conține temă implicită luminoasă și persistentă, layout Student, panoul și jurnalul Administrator cu endpointuri autorizate, modul instituțional configurabil, plafon și migrare MySQL, CLI securizat pentru creare, recuperare și retrogradare. Contul actual păstrează rolul Administrator.
- Dovezi deja obținute: 36 teste unitare, de configurare și politică, 16 integrare autentificare și administrare pe MySQL real și două teste dedicate înscrierii concurente. Lint, build, validatorul și verificările Chromium au trecut. Capturile locale etichetate sunt în `/tmp/ubook-previzualizari`.
- Reluare: verifică vizual cele două roluri local și obține aprobarea finală. Deschide PR, urmărește CI și integrează numai după aprobare. Înaintea activării live, actualizează protejat Compose și scriptul administrativ de pe EC2, aplică migrarea prin CD și verifică health. Configurează modul instituțional conform D-024 și testează cu pilotul autorizat. După lansare, creează Administratorul dedicat prin prompt ascuns, verifică autentificarea și panoul, apoi retrogradează contul vechi numai după confirmarea explicită a utilizatoarei. Catalogul, anunțurile, lista de dorințe, rezervările, chatul, raportările și schimburile circulare rămân etape de dezvoltare.

## Reluare — aprobarea publicării

Designul Student și Administrator a fost aprobat. Elementul „În pregătire” a fost eliminat din navigarea Student. Urmează CI, publicarea și activarea instituțională verificată. Catalogul începe după confirmarea lansării.

## Reluare — PR #9 și verificarea EC2

- Ramura `feat/fundatie-vizuala` este publicată. [PR #9](https://github.com/BaliciAnaMa/ubook/pull/9) conține candidatul aprobat și eliminarea meniului „În pregătire” în `3a8df1b`.
- Înainte de merge, preflight-ul SSM din sesiunea administrativă a întors AccessDenied înainte de executarea comenzii. Free Plan era activ, credit 107,500129 USD. Așteaptă reautentificarea profilului `ubook-proiect`, reia preflight-ul și verifică CI. Merge-ul declanșează deploy. După CD verde, instalează Compose și CLI-ul actualizate și activează modul instituțional sub lock, cu revenire la configurația anterioară dacă API-ul nu este sănătos. Scriptul temporar pregătit este `/tmp/ubook-activate-institutional.sh`; verifică-l înainte de aplicare.
- Nu s-a schimbat configurația live. Adminul dedicat se creează numai după instalarea scriptului, iar contul instituțional păstrează rolul. Etapa catalog începe după lansare verificată.

- CI pentru PR #9 a trecut la push (52122350566) și pull_request (52122356067). Merge-ul este în așteptare până la verificarea accesului administrativ EC2.

## Reluare — versiunea vizuală live și catalogul P64

- PR #9 a fost integrat prin `1d85ae3`. CI [52122933321](https://github.com/BaliciAnaMa/ubook/actions/runs/52122933321) și CD [52123178957](https://github.com/BaliciAnaMa/ubook/actions/runs/52123178957) au trecut. API health este 200. Configurația persistentă folosește modul instituțional cu Brevo și plafon 240, cu pilotul păstrat pentru revenire.
- CLI-ul root pentru administratorul dedicat este instalat. Utilizatoarea introduce datele direct în sesiunea interactivă EC2. Contul instituțional își păstrează rolul până la confirmarea noului cont.
- Ramura `feat/discipline-catalog` conține [planul Graffino](docs/PLAN-CATALOG-P64.md). Urmează aprobarea modelului detaliat și a opțiunii pentru imagini. Datele academice curente rămân de verificat din planurile și fișele oficiale. Nu importa rândurile de arhivă în seed-ul curent.

## Reluare — discipline, catalog și imagini

- Ramura `feat/discipline-catalog` continuă planul `fab3820`. Catalogul, disciplinele, anunțurile, moderarea și imaginile folosesc migrări versionate și operațiuni autorizate pe server.
- Import local verificat: o poziție ISM din arhiva oficială 2023–2024, apoi zero inserări la rerulare. Această poziție servește previzualizării de arhivă. Planurile și fișele aplicabile celor cinci programe în 2026–2027 trebuie validate înainte de popularea catalogului curent.
- Candidatul stochează imaginile ca fișiere WebP pe un director persistent. Lansarea necesită verificarea montării și o copie coerentă cu MySQL, conform [ghidului](docs/DEPLOY.md).
- Producția păstrează versiunea validată prin PR #9. Candidatul integrează lista de dorințe cu notificări, rezervările și confirmarea bilaterală. Cele patru teste focalizate pentru aceste module și catalog au trecut pe MySQL local. Înainte de lansare, verifică migrarea de la zero, testele MySQL, navigarea și protecția accesului. Menține Q-019 și Q-020 deschise pentru comportamentele schimbului circular încă nedecise.

- Reluare după acest punct: integrează și verifică evaluările, conversațiile private, raportările și schimburile circulare. Păstrează rolurile și permisiunile existente.

## Reluare — fluxurile P64 integrate în candidat

- `0c46d62` salvează catalogul, imaginile, lista de dorințe și rezervările. Candidatul adaugă chatul privat, notificările necitite, raportările cu acord explicit pentru mesajul ales, auditarea soluționării, evaluările după rezervări predate și schimburile circulare cu materiale concrete.
- MySQL local are 13 migrări aplicate. Cele opt teste focalizate de integrare au trecut, inclusiv generarea ciclului de trei persoane, exclusivitatea rezervării, refuzul, eliberarea, expirarea și confirmările. Rularea paralelă a fișierelor a produs conflicte între importurile sintetice. Testele de integrare rulează acum serial între fișiere, păstrând probele concurente în interiorul testelor. Suita unitară și de configurare a trecut 59 de teste, iar validatorul a trecut cu și fără `--fix`.
- Regulile temporare ale candidatului eliberează la termen propunerile neconfirmate și nu repropun automat un ciclu cu aceiași participanți și aceleași materiale. Q-019 rămâne pentru validare. Q-020 rămâne deschisă pentru anularea după acord sau predare parțială. Evaluările după schimbul circular folosesc același agregat anonim ca evaluările rezervărilor. Cele două teste MySQL pentru evaluări și schimburi au trecut din nou după ultima migrare.
- Înainte de PR și publicare: verifică fluxurile în browser cu rolurile Student și Administrator, completează sursele 2026–2027 și bibliografiile verificabile, apoi validează montarea EBS, copia criptată pereche și restaurarea MySQL plus imagini. Nu publica datele sintetice sau disciplina de arhivă ca date academice curente. Producția păstrează versiunea din PR #9.

- Previzualizare locală: `http://localhost:4186`. Proba HTTP a confirmat autentificarea, autorizarea și deconectarea conturilor sintetice Student și Administrator, sănătatea MySQL și răspunsurile `noindex` ale rutelor noi. Proba Chromium finală a fost blocată de biblioteca de sistem `libnspr4.so`. Verificarea vizuală a întregului candidat rămâne de făcut în browser.

## Reluare — remedierea sesiunii și candidatul verificat în browser

- În `1ed3730`, pe `feat/discipline-catalog`, interfața Student sincronizează sesiunea după schimbarea contului într-o filă a aceluiași browser și revalidează rolul prin API. Testul Chromium reproduce scenariul. Cererile Student păstrează autorizarea NestJS.
- Navigare Student laterală adaptabilă, profil separat, dashboard cu date API, catalog cu disciplină, an, categorie și interval de preț, revenire la filtre, fotografii selectate și previzualizate în formular. Panoul Administrator are tabele, import manual cu sursă și setări persistente auditate.
- Seed sintetic rulat de două ori numai pe MySQL local: 6 conturi, 15 anunțuri, 13 imagini la prima rulare și zero imagini suplimentare la a doua. [Instrucțiuni](README.md#set-local-pentru-demonstrație).
- Aplicația locală este la `http://localhost:4186`. Probele au verificat în Chromium publicarea cu fotografie, filtrele, mesajul către titular, sesizarea soluționată de Administrator, rezervarea, predarea bilaterală și evaluarea între două conturi Student. TypeScript, lint, build, 66 teste unitare/de configurare, 27 teste MySQL/HTTP, 5 teste Chromium, 2 teste de livrare și validatorul au trecut.
- Punct de reluare pentru lansare: [auditul P64](docs/AUDIT-P64.md). Obține lotul academic 2026–2027, verifică restaurarea perechii MySQL–imagini și clarifică Q-019/Q-020 înainte de publicare. Versiunea live corespunde PR #9. GitHub CI/CD pentru candidat așteaptă PR și aprobare.

## Reluare — candidat beta și condiții de lansare

- `1345db5` integrează chatul cu actualizare automată, administrarea utilizatorilor, navigarea și finisarea ecranelor Student. `ae56588` consemnează copia criptată și proba izolată de restaurare MySQL–imagini. Rezultatul verifică referințele din MySQL, identitatea octeților fișierului WebP și excluderea imaginilor orfane.
- `551d534` implementează D-027–D-029. Expirarea propunerilor notifică participanții, anularea după acceptare cere vot unanim înaintea predării, iar disputele păstrează blocările până la soluționarea auditată. Rezervarea cu o singură confirmare rămâne blocată după termen și poate fi raportată. Formulările din INTERVIEW.md sunt propuneri de validat ulterior, distincte de cercetarea deja colectată.
- Laboratorul local a aplicat toate cele 17 migrări de la zero. Integrarea MySQL/HTTP a trecut 28/28, inclusiv autorizarea, rezervarea concurentă, notificările, schimburile și autentificarea prin Mailpit. Proba vizuală a acoperit 7 pagini Student și 5 Administrator la 390 și 1280 px, în ambele teme. Caddyfile a trecut validarea locală. Rutele private valide trimit noindex, iar formele de URL inexistente primesc 404.
- Înainte de merge: verifică CI pe PR, spațiul și memoria EC2 prin acces autorizat, montarea EBS pentru imagini și instalează fișierele de operare aprobate, inclusiv utilitarul pentru copia pereche. Configurează pe instanță `REGISTRATION_MODE=pilot` și adresele autorizate, cu Brevo activ și secretele în fișierul protejat. Workflow-ul deploy declanșează publicarea la merge pe main. Proba reală Brevo cu noul candidat, persistarea imaginilor live și verificarea rollbackului după această lansare au loc după aprobare. Beta poate fi testată cu acoperire academică parțială, fără seed sintetic în producție.

## Reluare — beta publicată și catalogul academic

- Beta este disponibilă la [UBook](https://ubook-app.duckdns.org), din PR #10, merge `9cd7078`. [CI](https://github.com/BaliciAnaMa/ubook/actions/runs/52866315612) și [CD](https://github.com/BaliciAnaMa/ubook/actions/runs/52866590720) au trecut.
- În producție au fost confirmate două conturi distincte, cu rolurile Student și Administrator. Sesiunile instituționale anterioare au fost revocate la schimbarea rolului, iar operațiunea a fost auditată. Înscrierea rămâne în pilot. Configurația Brevo a fost verificată fără o nouă expediere.
- [Inventarul academic](CURRICULUM.md) consemnează verificarea surselor și zero poziții academice în producție. Următorul pas este obținerea planurilor IF și a fișelor aplicabile în 2026–2027 pentru ISM, CALC, TI, IEDM și EA. După validarea unui prim lot, folosește previzualizarea importului administrativ, verifică rezultatul și abia apoi aplică importul și testează publicarea cu o fotografie. Datele de arhivă și probele sintetice rămân locale.

## Reluare — interfața Student și filtrele academice

- Filtrele catalogului, listării disciplinelor și formularului de anunț folosesc aceeași selecție academică. La schimbarea unei opțiuni se golesc selecțiile dependente. Anii provin din durata programului, iar semestrele din pozițiile disponibile pentru contextul ales. Contractul C-003 păstrează filtrarea după cod și descrie și filtrarea după identificator.
- Zona Student grupează navigarea, pune căutarea și materialele recente în prim-plan și prezintă stări explicite când listele sunt goale. Interfața păstrează sigla, paleta și tema luminoasă implicită.
- Anexa ULBS din 2022 rămâne sursă de arhivă. Următorul pas pentru catalogul de producție este verificarea planurilor aplicabile în 2026–2027, cu prioritate pentru ISM.
