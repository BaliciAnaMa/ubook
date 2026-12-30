# Decizii — UBook

<!-- graffino-agentic:begin v1 -->
> Reguli obligatorii pentru cod. Stări: `approved`, `proposed`, `superseded-by <ID>`. Cere aprobarea utilizatorului la adăugare sau modificare.
<!-- graffino-agentic:end -->

Proiectul a fost redenumit din ULBooks în UBook la 2026-12-09. Mențiunile din deciziile aprobate păstrează denumirea folosită la momentul aprobării.

## Index
- D-001 · Un repository cu aplicații web și API distincte
- D-002 · Autentificare prin e-mail instituțional verificat și sesiune MySQL
- D-003 · Rolurile Student și Administrator și limitele accesului administrativ
- D-004 · Prisma ORM 7 și migrări MySQL versionate
- D-005 · Hash-ul parolelor cu bcrypt
- D-006 · Fluxul inițial Hello + login
- D-007 · Configurația inițială a autentificării
- D-008 · Identitatea vizuală și design tokens UBook
- D-009 · Paleta „Totul în cerneală” pentru UBook
- D-013 · Versiunile runtime și regulile Hello + Login
- D-014 · Confirmarea instituțională înainte de stabilirea parolei
- D-015 · Identitatea vizuală revizuită a primei versiuni UBook
- D-016 · Publicarea controlată și deploy prin OIDC
- D-018 · Monitorizarea gratuită a creditelor
- D-019 · Retenția datelor de autentificare și a copiilor
- D-020 · Durata și exclusivitatea rezervării
- D-021 · Confirmarea și eligibilitatea ciclurilor
- D-022 · Refuzul înainte de confirmarea completă
- D-023 · Acoperirea academică inițială și extensibilitatea ULBS
- D-024 · Înscriere instituțională cu limită comună de expediere
- D-025 · Cont dedicat Administrator prin operare securizată
- D-026 · Temă luminoasă la prima vizită
- D-027 · Expirarea propunerii de schimb neconfirmate
- D-028 · Acordul de anulare și disputa după începerea predării
- D-029 · Rezervarea cu o singură confirmare a predării

### [Hosting](decisions/hosting.md)
- D-010 · Găzduire planificată pe AWS EC2
- D-011 · Configurația EC2 aprobată pentru UBook
- D-012 · Publicarea inițială prin HTTPS pe IPv4 static

---

## D-001 · Un repository cu aplicații web și API distincte
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** ULBooks folosește un singur repository GitHub. `apps/web` conține frontendul React cu TypeScript, iar `apps/api` conține backendul Node.js cu NestJS. Backendul este modular, fără microservicii. MySQL rulează ca serviciu separat, cu volum persistent. Dezvoltarea locală folosește Docker Compose. În producție, frontendul și API-ul sunt disponibile pe același domeniu.
- **Why:** Un singur istoric simplifică verificarea schimbărilor care traversează frontendul, API-ul și baza de date. Un backend modular permite aplicarea regulilor tranzacționale fără coordonare între microservicii.
- **Rejected:** Repository-uri separate pentru web și API, din cauza efortului suplimentar de coordonare a schimbărilor și verificărilor.
- **Evidence:** Conversația proiectului din 2026-12-08, aprobarea explicită a utilizatoarei privind arhitectura ULBooks.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-08

## D-002 · Autentificare prin e-mail instituțional verificat și sesiune MySQL
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** ULBooks autentifică exclusiv conturi cu e-mail instituțional verificat și parolă proprie, stocată numai ca hash. Sesiunea este gestionată pe server și stocată în MySQL. Cookie-ul de sesiune folosește `HttpOnly`, `Secure` în producție și `SameSite=Lax`. Serverul aplică protecție CSRF pentru operațiile care schimbă date și limitează încercările de autentificare.
- **Why:** Verificarea confirmă accesul la căsuța instituțională. Sesiunea gestionată pe server permite revocarea accesului, iar MySQL păstrează sesiunile fără un serviciu suplimentar.
- **Rejected:** Integrarea cu autentificarea Microsoft a universității, exclusă explicit de utilizatoare.
- **Evidence:** Conversația proiectului din 2026-12-08, aprobarea explicită a mecanismului și a măsurilor de protecție.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-08

## D-003 · Rolurile Student și Administrator și limitele accesului administrativ
- **Status:** approved
- **Date:** 2026-12-08
- **Rule:** Studentul își gestionează anunțurile și lista de dorințe, rezervă materiale, participă la schimburi și conversații și trimite raportări. Administratorul examinează și soluționează raportări, ascunde sau restabilește anunțuri, suspendă sau reactivează conturi și gestionează discipline și bibliografii. Administratorul consemnează sursele catalogului și arhivează intrările pentru a păstra legăturile existente. La suspendarea unui cont se revocă sesiunile active. Atribuirea rolului Administrator este controlată separat. Serverul verifică rolul și accesul la resursă.
- **Rule:** Conversațiile sunt accesibile participanților. Administratorul poate vedea doar mesajul selectat și transmis explicit ca dovadă. Înainte de trimitere, interfața informează studentul că mesajul selectat devine vizibil Administratorului.
- **Rule:** Acțiunile administrative se înregistrează cu autor, dată și motiv.
- **Why:** Permisiunile permit soluționarea raportărilor și administrarea catalogului, limitează expunerea conversațiilor și păstrează istoricul deciziilor administrative.
- **Evidence:** Conversația proiectului din 2026-12-08, aprobarea explicită a rolurilor, permisiunilor, informării studentului și înregistrării acțiunilor.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-08

## D-004 · Prisma ORM 7 și migrări MySQL versionate
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Folosește o versiune stabilă Prisma ORM 7 compatibilă cu MySQL și versiunea Node.js aleasă. Păstrează schema și migrările în `apps/api/prisma/`. Accesul din NestJS trece printr-un modul comun cu o instanță `PrismaClient` per proces.
- **Rule:** Revizuiește SQL-ul generat și versionează migrările. Aplică același istoric în CI, pe MySQL de test, și la deploy, înainte de pornirea noii versiuni.
- **Rule:** Folosește MySQL Workbench pentru inspectare și administrare. Schimbările de schemă trec prin migrări versionate. Păstrează datele sintetice de test separat de datele reale folosite în producție.
- **Why:** Prisma oferă un client TypeScript și un flux cunoscut de utilizatoare. Istoricul comun de migrări permite reproducerea structurii bazei în test și producție.
- **Rejected:** TypeORM ar introduce o unealtă suplimentară de învățat pentru prima livrare.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea explicită a Prisma ORM 7 și a fluxului MySQL.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-005 · Hash-ul parolelor cu bcrypt
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Folosește bcrypt cu un factor de cost de minimum 10. Validează limita de 72 de octeți UTF-8 pe server înainte de hash. Respinge parolele care depășesc limita. Măsoară performanța pentru factorul de cost ales.
- **Why:** Utilizatoarea poate explica algoritmul și verificările la susținere. Validarea împiedică trunchierea silențioasă a parolelor.
- **Rejected:** Argon2id, în favoarea unei tehnologii pe care utilizatoarea o cunoaște deja.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea explicită a bcrypt și a pragurilor de validare.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-006 · Fluxul inițial Hello + login
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Prima versiune include o pagină publică în română, înregistrare, confirmarea adresei instituționale, autentificare, o pagină protejată și deconectare. Conturile înregistrate primesc rolul Student. Rolul Administrator se atribuie prin procesul controlat stabilit pentru evaluare.
- **Rule:** Serverul verifică domeniul dintr-o listă configurabilă și trimite un link de confirmare cu utilizare unică și expirare. Testează domeniile neacceptate, autentificarea înainte și după confirmare și invalidarea sesiunii la deconectare.
- **Rule:** Verifică live livrarea e-mailului de confirmare și conexiunea MySQL prin `/api/health`.
- **Why:** Jalonul inițial cere un flux complet de autentificare, verificabil atât în CI, cât și pe URL-ul public.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea explicită a funcționalităților primei versiuni.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-007 · Configurația inițială a autentificării
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Verifică domeniul adresei prin potrivire exactă cu lista configurată pe server. Linkul de confirmare expiră după 60 de minute și poate fi folosit o singură dată. Stochează hash-ul tokenului în MySQL. Limitează retrimiterile și invalidează linkul anterior la emiterea unuia nou.
- **Rule:** Pornește cu bcrypt la factorul de cost 10 și măsoară latența înainte de creșterea lui. Limitează autentificarea la 5 încercări eșuate în 15 minute per pereche cont–IP, cu o limită separată per IP, calibrată pentru rețele partajate. Mesajele de eroare nu dezvăluie existența contului.
- **Rule:** Sesiunea expiră după cel mult 8 ore de la autentificare sau după 30 de minute de inactivitate. Regenerează identificatorul sesiunii la autentificare. Invalidează sesiunea pe server la deconectare și sesiunile active la suspendarea contului.
- **Rule:** Confirmă domeniile eligibile, expeditorul și livrarea prin Brevo înainte de configurarea live. Folosește o căsuță de test locală și un expeditor de test în CI. Confirmă accesul evaluatorului la cele două roluri înainte de a finaliza conturile de evaluare.
- **Why:** Valorile inițiale limitează reutilizarea linkurilor, încercările repetate și expunerea sesiunilor pe calculatoare partajate. Verificarea livrării și a eligibilității permite validarea fluxului instituțional real.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea configurației de pornire și menținerea verificărilor pentru domenii, Brevo și evaluator.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-008 · Identitatea vizuală și design tokens UBook
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** UBook combină navigarea și acțiunile din „Schimb în campus” cu prezentarea editorială din „Raftul comun”. Folosește paleta light și dark, tipografia, dimensiunile, spațierea, contururile, focusul și stările definite în [DESIGN.md](../design/DESIGN.md).
- **Rule:** Logo-ul combină o carte deschisă cu litera U și un colț de pagină ridicat. Folosește Bricolage Grotesque pentru titluri, Atkinson Hyperlegible Next pentru interfață și iconițe Lucide pentru controale.
- **Rule:** Proiectează pentru WCAG 2.2 AA și pentru telefon, tabletă și desktop. Folosește componente consecvente, etichete persistente, feedback în română și mișcare redusă conform preferinței utilizatorului.
- **Why:** Identitatea comună leagă materialele de studiu de un flux simplu de navigare și schimb între studenți.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea tokenurilor, paletei, tipografiei, componentelor și conceptului logo.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-009 · Paleta „Totul în cerneală” pentru UBook
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Aplică paleta C, „Totul în cerneală”, în temele light și dark, conform [DESIGN.md](../design/DESIGN.md). Diferențiază vânzarea prin ambră, schimbul prin prună temperată și oferirea gratuită prin verde, fiecare cu text și iconiță. Folosește culoarea de text secundar pentru placeholder.
- **Rule:** Alegerea actualizează paleta aprobată inițial în D-008. Sigla, tipografia, regulile componentelor și ilustrațiile albastre aprobate rămân parte din identitate.
- **Why:** Suprafețele neutre scot în evidență materialele, iar accentele distincte ajută studenții să scaneze tipurile de oferte.
- **Rejected:** Variantele A și B rămân în comparația de palete. Utilizatoarea a ales explicit varianta C.
- **Evidence:** Conversația proiectului din 2026-12-09, alegerea și aprobarea explicită a variantei C.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-013 · Versiunile runtime și regulile Hello + Login
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Folosește Node.js 22 LTS, React, NestJS, MySQL 8.4 și Prisma ORM 7. Rulează integrarea în CI cu MySQL real.
- **Rule:** Parola are minimum 15 caractere și maximum 72 de octeți UTF-8. Permite cel mult trei solicitări de retrimitere pe oră per cont. Conturile publice primesc rolul Student și nu pot alege rolul Administrator.
- **Why:** Valorile fixe fac verificabil contractul Hello + Login, păstrând același motor de baze de date în dezvoltare și CI.
- **Evidence:** Clarificările explicite ale utilizatoarei la aprobarea implementării Hello + Login.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-014 · Confirmarea instituțională înainte de stabilirea parolei
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Înscrierea începe numai cu adresa eligibilă. Confirmarea explicită consumă tokenul de e-mail și permite stabilirea parolei timp de 15 minute. Crearea sau activarea contului Student și consumarea permisiunii se fac atomic. Urmează autentificarea separată.
- **Rule:** Limitele inițierii sunt configurabile și pornesc de la 20 de solicitări pe IP și trei pe adresă într-o oră. Răspunsul pentru adrese eligibile este generic. Linkul de confirmare expiră după o oră, iar retrimiterea rămâne limitată la trei solicitări pe oră per adresă.
- **Why:** Persoana care deține căsuța alege parola. Limitele acoperă atât expedierea către o adresă, cât și înscrierile inițiate de la aceeași sursă.
- **Evidence:** Aprobarea explicită a Q-012 și a planului de revizuire. Detaliază fluxul inițial din D-006 și D-007.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-015 · Identitatea vizuală revizuită a primei versiuni UBook
- **Status:** approved
- **Date:** 2026-12-10
- **Rule:** Cele cinci ecrane Hello + Login folosesc paleta și variantele de siglă din revizuirea aprobată, inclusiv faviconul SVG, sigla compactă și sigla completă în ambele teme. Titlul public este „UBook – Bursa de cărți și materiale între studenți”.
- **Why:** Cartea deschisă și săgețile exprimă circulația materialelor, iar accentele de culoare diferențiază secțiunile.
- **Evidence:** Aprobarea din 2026-12-10 și intrările DS pentru revizuirea Hello + Login din registrul de design.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-10

## D-016 · Publicarea controlată și deploy prin OIDC
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** Folosește `https://ubook-app.duckdns.org` ca origine publică unică, Elastic IP existent și HTTPS automat Caddy. Publică imagini OCI publice GHCR fără secrete sau date personale, prin digest. Declanșează CD separat după CI verde pe versiunea curentă din main, cu OIDC și document SSM dedicat instanței.
- **Rule:** Activarea CD și publicarea cer aprobarea explicită. Păstrează datele MySQL pe EBS, aplică migrările Prisma și verifică sănătatea API prin HTTPS. Păstrează copii criptate și exportă o copie locală. Revenirea la imaginile precedente cere verificarea compatibilității schemei.
- **Why:** Asigură o lansare repetabilă, cu identitate temporară și date persistente.
- **Evidence:** Planul de publicare aprobat înaintea întreruperii și aprobarea originii oficiale la 24 decembrie 2026.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-24

## D-018 · Monitorizarea gratuită a creditelor
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** Bugetul personal este 0 lei. Păstrează AWS Free Plan și creditele existente. Folosește AWS Budgets standard numai dacă notificările sunt gratuite, cu reperul lunar de 25 USD brut și alerte la 75% și 90%. Oprește configurarea opțiunilor care solicită plată personală sau schimbarea planului.
- **Why:** Respectă condiția financiară a utilizatoarei și actualizează monitorizarea manuală descrisă în D-012.
- **Evidence:** Aprobarea explicită a notificărilor gratuite și a bugetului personal zero.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23

## D-019 · Retenția datelor de autentificare și a copiilor
- **Status:** approved
- **Date:** 2026-12-23
- **Rule:** Elimină cererile și tokenurile expirate și sesiunile expirate sau inactive în maximum 24 de ore. Elimină contoarele după fereastra maximă, cu marjă de maximum 24 de ore. Păstrează istoricul administrativ separat.
- **Rule:** Păstrează copii criptate rotative șapte zile și o copie locală verificată. Eliminarea copiilor depășite urmează confirmării restaurării și exportului.
- **Why:** Aplică minimizarea datelor și reduce creșterea bazei și a spațiului de backup.
- **Evidence:** Aprobarea explicită Q-014 din conversație.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-23

## D-020 · Durata și exclusivitatea rezervării
- **Status:** approved
- **Date:** 2026-12-24
- **Rule:** Rezervarea durează implicit 7 zile, configurabil. Un material nu poate avea simultan două rezervări active incompatibile. La expirare sau anulare devine disponibil dacă nu este implicat în altă operațiune validă.
- **Why:** Cinci dintre cei opt respondenți din Inginerie preferă șapte zile, iar trei preferă 48 de ore. Exclusivitatea tranzacțională este cerută de P64.
- **Evidence:** [INTERVIEW.md](../../INTERVIEW.md), Q-015 și aprobarea explicită.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-24

## D-021 · Confirmarea și eligibilitatea ciclurilor
- **Status:** approved
- **Date:** 2026-12-24
- **Rule:** Confirmarea are termen implicit de 24 de ore, configurabil. Lungimea maximă este configurabilă, cu suport inițial pentru două și trei persoane. Fiecare legătură corespunde unui material concret și disponibil. Fiecare participant confirmă pentru sine, iar propunerea necesită acordul tuturor.
- **Why:** 24 de ore este opțiunea cu cele mai multe răspunsuri. Materialele disponibile și acordurile individuale păstrează integritatea schimbului cerută de P64.
- **Evidence:** [INTERVIEW.md](../../INTERVIEW.md), Q-016 și aprobarea explicită.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-24

## D-022 · Refuzul înainte de confirmarea completă
- **Status:** approved
- **Date:** 2026-12-24
- **Rule:** Refuzul anulează propunerea inițială, notifică ceilalți participanți și eliberează în siguranță blocările ori rezervările asociate exclusiv propunerii. Sistemul caută un alt ciclu valid, dacă există. Alternativa cere acorduri noi de la toți. Un singur refuz nu atrage sancțiuni automate. Abuzurile repetate pot fi tratate prin raportare și moderare.
- **Why:** Trei respondenți propun un înlocuitor, iar unul menționează notificarea. Anularea și reconfirmarea protejează schimbul împotriva transferurilor parțiale fără consimțământ.
- **Evidence:** [INTERVIEW.md](../../INTERVIEW.md), Q-017 și aprobarea explicită. Expirarea și anularea ulterioară sunt discutate separat în Q-019 și Q-020.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-24

## D-023 · Acoperirea academică inițială și extensibilitatea ULBS
- **Status:** approved
- **Date:** 2026-12-24
- **Rule:** Acoperirea inițială include ISM, CALC, TI, IEDM și EA, pentru cohortele active din anii I–IV în 2026–2027. Acestea sunt programele reprezentate în cercetare. Sursele academice provin exclusiv de la ULBS.
- **Rule:** Facultățile, programele, duratele de studiu și planurile pe promoții sunt date gestionabile fără schimbarea codului. Dezactivarea unei entități academice păstrează istoricul anunțurilor, rezervărilor și schimburilor. Modelul relațional detaliat necesită o aprobare separată.
- **Why:** Datele inițiale răspund proiectului P64, iar înregistrarea structurii academice ca date permite extinderea la nivelul ULBS.
- **Evidence:** [INTERVIEW.md](../../INTERVIEW.md), [CURRICULUM.md](../../CURRICULUM.md) și aprobarea explicită.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-24

## D-024 · Înscriere instituțională cu limită comună de expediere
- **Status:** approved
- **Date:** 2026-12-26
- **Rule:** Înscrierea publică acceptă exclusiv domeniul exact ulbsibiu.ro, cu confirmare obligatorie prin Brevo și rol implicit Student. Pilotul rămâne modul implicit de configurare și poate fi reactivat fără schimbări de cod.
- **Rule:** Inițierea și retrimiterea împart un plafon configurabil, de cel mult 240 de trimiteri în 24 de ore, redus dacă este nevoie pentru trimiterile din același cont Brevo. La epuizare, răspunsul permite reîncercarea ulterioară fără a crea un cont sau a invalida linkuri existente.
- **Why:** Deschiderea a fost aprobată după validarea pilotului, cu condiția verificării securității și a cotelor reale.
- **Evidence:** Confirmarea pilotului și aprobarea din conversație. Păstrează celelalte condiții Brevo, Mailpit și confidențialitate din D-017.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-26

## D-025 · Cont dedicat Administrator prin operare securizată
- **Status:** approved
- **Date:** 2026-12-26
- **Rule:** Operatorul poate crea sau recupera prin CLI protejat un cont Administrator dedicat, inclusiv din afara ULBS. Folosește mecanismul existent de autentificare și parole de minimum 15 caractere. Înregistrarea publică nu acordă roluri privilegiate sau excepții de domeniu.
- **Rule:** Crearea, recuperarea și schimbările de rol se auditează. Sesiunile conturilor afectate sunt revocate. Contul pilot este retrogradat numai după confirmarea explicită că noul Administrator se poate autentifica și folosi panoul.
- **Why:** Permite verificarea separată a rolurilor, păstrând identitatea instituțională pentru Student și controlul administrativ al excepției.
- **Evidence:** Aprobarea explicită a conturilor distincte și a mecanismului de recuperare.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-26

## D-026 · Temă luminoasă la prima vizită
- **Status:** approved
- **Date:** 2026-12-26
- **Rule:** Light Mode este implicit, indiferent de tema sistemului. Alegerea manuală validă se păstrează în cheia localStorage ubook-tema și se aplică înaintea primei afișări, inclusiv pe rutele publice și în ambele zone autentificate.
- **Why:** Păstrează identitatea optată de utilizatoare și elimină afișarea temporară a unei alte teme.
- **Evidence:** Aprobarea explicită a temei luminoase implicite și a memorării alegerii.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-26

## D-027 · Expirarea propunerii de schimb neconfirmate
- **Status:** approved
- **Date:** 2026-12-30
- **Rule:** La termen, propunerea fără acord unanim expiră. Materialele se eliberează, participanții primesc o notificare în aplicație, iar căutarea alternativelor continuă. Aceeași combinație de participanți și materiale nu este retrimisă automat.
- **Why:** Materialele redevin disponibile când acordul nu s-a obținut la termen.
- **Evidence:** Q-019 și aprobarea explicită a responsabilului. Formularea de interviu este propusă pentru validare ulterioară.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-30

## D-028 · Acordul de anulare și disputa după începerea predării
- **Status:** approved
- **Date:** 2026-12-30
- **Rule:** După acceptare, anularea cere acordul tuturor până la prima confirmare de predare ori primire. După acea confirmare, participanții pot continua predarea sau pot semnala o dispută. În dispută, materialele rămân blocate până la soluționarea manuală, auditată, pe fiecare material.
- **Why:** Materialele deja predate cer o verificare a situației fizice înainte de eliberarea blocărilor.
- **Evidence:** Q-020 și aprobarea explicită a responsabilului. Formularea de interviu este propusă pentru validare ulterioară.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-30

## D-029 · Rezervarea cu o singură confirmare a predării
- **Status:** approved
- **Date:** 2026-12-30
- **Rule:** Dacă există o singură confirmare, materialul rămâne blocat și după expirarea termenului. Celălalt participant este notificat și poate confirma ulterior. Participanții pot raporta cazul pentru clarificare auditată.
- **Why:** O confirmare poate semnala că materialul a fost deja transmis.
- **Evidence:** Q-022 și aprobarea explicită a responsabilului. Formularea de interviu este propusă pentru validare ulterioară.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-30
