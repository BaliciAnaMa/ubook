# Întrebări deschise — UBook

<!-- graffino-agentic:begin v1 -->
> Consemnează necunoscutele și exclude lucrul care depinde de ele. Utilizatorul
> răspunde la întrebări. Agentul poate adăuga `Proposed answer` pe baza dovezilor,
> cu starea `investigating` până la confirmare. Păstrează intrările rezolvate cu
> răspunsul și data. Consemnează o decizie sau un tipar când răspunsul le stabilește.
<!-- graffino-agentic:end -->

## Index
- Q-001 · Care este scopul aplicației și cine o va folosi? · _answered_
- Q-002 · Ce platformă și stack va folosi proiectul și va avea interfață grafică?
- Q-003 · Care sunt comenzile pentru instalare, rulare, build, teste, lint și verificarea tipurilor?
- Q-004 · Cum vor fi gestionate versiunile, lansarea și deploy-ul aplicației?
- Q-005 · Ce furnizor de hosting va găzdui UBook? · _answered_
- Q-006 · Ce domenii instituționale sunt acceptate?
- Q-007 · Ce serviciu va trimite e-mailurile UBook?
- Q-008 · Care este durata sesiunii? · _answered_
- Q-009 · Cum primește evaluatorul acces la ambele roluri?
- Q-010 · Ce algoritm va fi folosit pentru hash-ul parolelor? · _answered_
- Q-011 · Ce configurație EC2 se încadrează în creditul disponibil? · _answered_

---

## Q-001 · Care este scopul aplicației și cine o va folosi?
- **Status:** answered 2026-12-09
- **Blocks:** Scopul produsului și vocabularul de domeniu.
- **Who answers:** Responsabilul proiectului
- **Answer:** UBook este bursa de cărți și materiale de studiu pentru studenții Facultății de Inginerie, ULBS, realizată ca proiect individual P64 la Tehnologii Web II.

## Q-002 · Ce platformă și stack va folosi proiectul și va avea interfață grafică?
- **Status:** open
- **Blocks:** Arhitectura, instrumentele și documentația de design.
- **Who answers:** Responsabilul proiectului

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
