---
name: build
description: Aplică un plan aprobat sau o remediere mică, începând cu testele când există o suită.
---
<!-- graffino-agentic:begin v1 -->

# /build

Urmează planul aprobat. Dacă planul nu se poate aplica, oprește-te și raportează
motivul. Cere aprobarea explicită înainte de implementarea aplicației.

## 1. Ramură
Pornește din ramura implicită (`develop` dacă există), pe `feat|fix|chore/<nume>`.
Cere aprobarea înainte de commit, push, merge, tag sau publicarea unei versiuni.
Pentru părți independente, folosește câte un `builder` într-un worktree izolat.
Integrează commit-urile aprobate pe ramura de lucru și verifică din nou după conflicte.

**Modulul de echipă:** Dacă există `Team workflow`, lucrează pe ramura de integrare
și respectă aprobările din `AGENTS.md`. Când autorul testelor le-a scris deja, treci
la pasul 3. Sub `/start`, returnează rezultatul în formatul din `builder.md`.
În celelalte cazuri, actualizează jurnalul ticket-ului.

## 2. Teste întâi când există o suită
Scrie testele în stilul proiectului. Rulează-le și verifică dacă eșuează din cauza
comportamentului lipsă. Cu aprobare explicită, creează commit-ul pentru teste.
Dacă suita lipsește, consemnează cum vei verifica manual fiecare comportament.

## 3. Cod
- Reutilizează exemplul cel mai apropiat și tiparele `approved` din plan.
- Scrie cod până trec testele. Păstrează aserțiunile existente. Raportează corecțiile
  mecanice din teste, cum ar fi căile și configurarea.
- Justifică dependențele, abstracțiile, refactorizările și opțiunile noi.
- Corectează defectele introduse de lucrarea ta. Pentru un defect existent care
  blochează un criteriu aprobat și are un rezultat clar, scrie întâi testul care
  îl reproduce. Raportează celelalte defecte. Cere clarificare pentru cerințe incompatibile.

## 4. Verificare
Rulează verificările din secțiunea 6 a `AGENTS.md`. Consemnează rezultatele,
mesajele de eroare și motivele pentru verificările omise.

## 5. Consemnare
Notează practicile reutilizabile ca tipare `candidate`, constrângerile ca propuneri
de decizie și necunoscutele ca intrări Q-. Cu aprobare explicită, creează commit-ul
cu mesaj în română și trailerul de coautor al sesiunii, când este disponibil.

## 6. Raport
Prezintă fișierele modificate, testele, aserțiunile schimbate, rezultatele verificărilor,
defectele corectate, abaterile de la plan și intrările din registru. Cere aprobarea
înainte de integrarea în ramura implicită.
<!-- graffino-agentic:end -->
