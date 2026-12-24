# Întrebări deschise — UBook

<!-- graffino-agentic:begin v1 -->
> Consemnează necunoscutele și exclude lucrul care depinde de ele. Utilizatorul
> răspunde la întrebări. Agentul poate adăuga `Proposed answer` pe baza dovezilor,
> cu starea `investigating` până la confirmare. Păstrează intrările rezolvate cu
> răspunsul și data. Consemnează o decizie sau un tipar când răspunsul le stabilește.
<!-- graffino-agentic:end -->

## Index
- Q-001 · Care este scopul aplicației și cine o va folosi? · _answered_
- Q-002 · Ce platformă și stack va folosi proiectul și va avea interfață grafică? · _answered_
- Q-003 · Care sunt comenzile pentru instalare, rulare, build, teste, lint și verificarea tipurilor?
- Q-004 · Cum vor fi gestionate versiunile, lansarea și deploy-ul aplicației?
- Q-005 · Ce furnizor de hosting va găzdui UBook? · _answered_
- Q-006 · Ce domenii instituționale sunt acceptate?
- Q-007 · Ce serviciu va trimite e-mailurile UBook?
- Q-008 · Care este durata sesiunii? · _answered_
- Q-009 · Cum primește evaluatorul acces la ambele roluri?
- Q-010 · Ce algoritm va fi folosit pentru hash-ul parolelor? · _answered_
- Q-011 · Ce configurație EC2 se încadrează în creditul disponibil? · _answered_
- Q-012 · Cum legăm confirmarea adresei de persoana care a ales parola? · _answered_
- Q-013 · Ce subdomeniu gratuit va folosi UBook? · _investigating_
- Q-014 · Cât păstrăm înregistrările de autentificare expirate? · _answered_
- Q-015 · Care este durata implicită a rezervării? · _answered_
- Q-016 · Cât timp au participanții pentru confirmarea unui schimb circular? · _answered_
- Q-017 · Ce se întâmplă dacă un participant refuză schimbul circular? · _answered_
- Q-018 · Acceptă profesorul chestionarul ca input uman pentru cerința celor trei interviuri individuale?

### [Catalog si schimburi](questions/catalog-si-schimburi.md)
- Q-019 · Ce se întâmplă la expirarea unei propuneri circulare neconfirmate complet?
- Q-020 · Cum se anulează un schimb circular după confirmarea completă sau după începutul predării?
- Q-021 · Ce forme de studiu IEDM intră în catalogul inițial?

---

## Q-001 · Care este scopul aplicației și cine o va folosi?
- **Status:** answered 2026-12-09
- **Blocks:** Scopul produsului și vocabularul de domeniu.
- **Who answers:** Responsabilul proiectului
- **Answer:** UBook este bursa de cărți și materiale de studiu pentru studenții Facultății de Inginerie, ULBS, realizată ca proiect individual P64 la Tehnologii Web II.

## Q-002 · Ce platformă și stack va folosi proiectul și va avea interfață grafică?
- **Status:** answered 2026-12-09
- **Blocks:** Arhitectura, instrumentele și documentația de design.
- **Who answers:** Responsabilul proiectului
- **Answer:** Interfață web React cu TypeScript, backend NestJS pe Node.js 22 LTS, MySQL 8.4 și Prisma ORM 7.
- **Recorded as:** D-001, D-004 și D-013.

## Q-003 · Care sunt comenzile pentru instalare, rulare, build, teste, lint și verificarea tipurilor?
- **Status:** open
- **Blocks:** Configurarea locală și verificările aplicației.
- **Who answers:** Responsabilul proiectului

## Q-004 · Cum vor fi gestionate versiunile, lansarea și deploy-ul aplicației?
- **Status:** open
- **Blocks:** Procedurile de lansare și deploy.
- **Who answers:** Responsabilul proiectului

## Q-005 · Ce furnizor de hosting va găzdui UBook?
- **Status:** answered 2026-12-09
- **Blocks:** Alegerea furnizorului de hosting.
- **Who answers:** Responsabilul proiectului
- **Answer:** AWS EC2, cu activarea condiționată de verificarea configurației și a consumului estimat de credite.
- **Recorded as:** D-010.

## Q-006 · Ce domenii instituționale sunt acceptate?
- **Status:** open
- **Blocks:** Validarea eligibilității adreselor pentru înregistrare.
- **Who answers:** Responsabilul proiectului
- **Owner note:** `ulbsibiu.ro` este un domeniu candidat semnalat de utilizatoare. Lista acceptată rămâne de verificat.

## Q-007 · Ce serviciu va trimite e-mailurile UBook?
- **Status:** open
- **Blocks:** Trimiterea linkurilor de verificare și de resetare a parolei.
- **Who answers:** Responsabilul proiectului
- **Owner note:** Evaluează planul gratuit Brevo prin API HTTPS. Orice cost suplimentar cere aprobarea explicită a utilizatoarei.

## Q-008 · Care este durata sesiunii?
- **Status:** answered 2026-12-09
- **Blocks:** Expirarea sesiunii și durata de viață a cookie-ului.
- **Who answers:** Responsabilul proiectului
- **Answer:** Maximum 8 ore de la autentificare și maximum 30 de minute de inactivitate.
- **Recorded as:** D-007.

## Q-009 · Cum primește evaluatorul acces la ambele roluri?
- **Status:** open
- **Blocks:** Pregătirea conturilor de evaluare cu respectarea autentificării instituționale.
- **Who answers:** Responsabilul proiectului

## Q-010 · Ce algoritm va fi folosit pentru hash-ul parolelor?
- **Status:** answered 2026-12-09
- **Blocks:** Alegerea algoritmului, parametrilor și testelor pentru parole.
- **Who answers:** Responsabilul proiectului
- **Answer:** bcrypt cu factor de cost de minimum 10, limită de 72 de octeți și testare de performanță.
- **Recorded as:** D-005.

## Q-011 · Ce configurație EC2 se încadrează în creditul disponibil?
- **Status:** answered 2026-12-09
- **Blocks:** Lansarea infrastructurii de producție.
- **Who answers:** Responsabilul proiectului
- **Answer:** Configurația din D-011 și publicarea din D-012 au fost aprobate și aplicate pe contul `FREE` activ. IPv4-ul Elastic IP a fost alocat și asociat în Stockholm fără schimbarea planului. Estimarea include tariful integral pentru IPv4.
- **Recorded as:** D-011 și D-012.

## Q-012 · Cum legăm confirmarea adresei de persoana care a ales parola?
- **Status:** answered 2026-12-10
- **Blocks:** Deschiderea înregistrării publice în producție.
- **Who answers:** Responsabilul proiectului
- **Answer:** Utilizatorul introduce adresa instituțională, confirmă adresa prin link, alege parola și finalizează crearea contului înainte de autentificare. Se limitează inițierea înscrierii atât per IP, cât și per adresă, fără dezvăluirea existenței conturilor.
- **Owner note:** Planul de implementare și validarea designului așteaptă aprobarea separată.

## Q-013 · Ce subdomeniu gratuit va folosi UBook?
- **Status:** investigating
- **Blocks:** Configurarea adresei publice nominale și a certificatului aferent.
- **Who answers:** Responsabilul proiectului
- **Proposed answer:** Verifică disponibilitatea în Duck DNS pentru `ubook-studenti.duckdns.org`. La interogarea DNS publică din 2026-12-10, `ubook.duckdns.org` avea deja un record A, iar alternativa răspundea NXDOMAIN. Răspunsul NXDOMAIN nu confirmă disponibilitatea în contul furnizorului.
- **Owner note:** După aprobare, folosește IPv4-ul Elastic IP existent, HTTPS automat Caddy cu datele de certificat pe volumul existent și actualizează `APP_ORIGIN`. Nu sunt necesare un domeniu cumpărat sau resurse AWS suplimentare.

## Q-014 · Cât păstrăm înregistrările de autentificare expirate?
- **Status:** answered 2026-12-23
- **Blocks:** Lansarea cu date ale studenților și definirea curățării automate.
- **Who answers:** Responsabilul proiectului
- **Answer:** elimină cererile și tokenurile expirate în maximum 24 de ore după expirare, sesiunile expirate sau inactive în maximum 24 de ore și contoarele după încheierea celei mai lungi ferestre aplicabile, cu o marjă de maximum 24 de ore. Păstrează istoricul administrativ separat. Păstrează copii criptate rotative pentru șapte zile și o copie locală verificată, cu ștergerea copiilor depășite după confirmarea restaurării. Politica a fost aprobată explicit la 23 decembrie 2026.
- **Owner note:** Review-ul PR a identificat că expirarea este verificată la acces, iar rândurile expirate rămân în MySQL. Baza folosită de CI conține date sintetice și este recreată la fiecare rulare.

## Q-015 · Care este durata implicită a rezervării?
- **Status:** answered 2026-12-24
- **Blocks:** Regulile rezervării și testele expirării.
- **Who answers:** Responsabilul proiectului
- **Answer:** 7 zile, configurabil. Rezervările active incompatibile se exclud, iar expirarea sau anularea disponibilizează materialul dacă nu există altă operațiune validă.
- **Recorded as:** D-020.

## Q-016 · Cât timp au participanții pentru confirmarea unui schimb circular?
- **Status:** answered 2026-12-24
- **Blocks:** Expirarea propunerilor circulare și testele aferente.
- **Who answers:** Responsabilul proiectului
- **Answer:** 24 de ore, configurabil, cu acordul individual al tuturor. Lungime maximă configurabilă, cu suport inițial pentru doi și trei participanți și câte un material concret disponibil pe fiecare legătură.
- **Recorded as:** D-021.

## Q-017 · Ce se întâmplă dacă un participant refuză schimbul circular?
- **Status:** answered 2026-12-24
- **Blocks:** Algoritmul de schimb, notificările și testele refuzului.
- **Who answers:** Responsabilul proiectului
- **Answer:** Anulare, notificare, eliberarea blocărilor exclusive și căutarea unui alt ciclu valid cu acorduri noi. Un singur refuz nu atrage sancțiuni automate. Abuzurile repetate pot fi raportate și moderate.
- **Recorded as:** D-022.

## Q-018 · Acceptă profesorul chestionarul ca input uman pentru cerința celor trei interviuri individuale?
- **Status:** open
- **Blocks:** Confirmarea îndeplinirii integrale a inputului uman P64.
- **Who answers:** Profesorul, prin responsabilul proiectului
- **Owner note:** Există nouă răspunsuri voluntare anonimizate, dintre care opt de la Inginerie, colectate prin Google Forms în 9–12 decembrie 2026. Dacă sunt obligatorii interviurile individuale, acestea trebuie completate și documentate real.
