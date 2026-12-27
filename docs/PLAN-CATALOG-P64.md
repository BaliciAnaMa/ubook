# Plan Graffino — Discipline și catalog UBook

Dimensiune L. Implementarea este împărțită în trei livrări, cu teste înaintea codului, review și verificare în CI. Modelul detaliat și stocarea imaginilor sunt propuse pentru aprobare.

## 1. Discipline și import

- Păstrează entități distincte pentru facultate, program și formă de studiu, plan cu promoție și versiune, disciplină și poziția ei în plan. Poziția păstrează codul oficial, anul, semestrul, creditele și sursa. Leagă bibliografia de poziția din plan. Reutilizează o disciplină între programe numai cu echivalență verificată.
- Importă JSON din surse ULBS, cu previzualizare care raportează intrările noi, duplicatele și conflictele. Cheile se bazează pe contextul academic și codul oficial. Aplică într-o tranzacție și păstrează istoricul când se dezactivează o intrare.
- Construiește listare și detaliu cu căutare, filtre și paginare. Administratorul gestionează pozițiile și sursele prin API autorizat, cu audit. Folosește starea fără date până avem rânduri confirmate pentru 2026–2027. Nu importa reperele de arhivă ca programă curentă.
- Teste MySQL: reimport identic și concurent, referințe nevalide, păstrarea istoricului, filtrare și refuzul scrierii pentru Student.

## 2. Anunțuri și catalog

- Un anunț indică titularul, disciplina din plan, titlul materialului, ediția dacă se aplică, starea, descrierea și tipul ofertei. Propunere: preț în bani întregi pentru vânzare, fără preț pentru schimb sau gratuit. Costul mediu al disciplinei se calculează din vânzările active cu preț și afișează o stare clară când lipsesc.
- Permite creare, vizualizare, editare și gestionare de către titular. Administratorul poate modera cu motiv și audit. Catalogul afișează numai anunțurile publicabile, cu căutare, filtre și paginare. Numărul de anunțuri active din panou vine din MySQL.
- Integrează acțiunile reale în pagina Student, cu banner mai compact, ilustrația păstrată, acces la publicare și discipline și anunțuri recente.
- Teste: separarea titularilor, moderare autorizată, validarea tip/preț, paginare stabilă și cost mediu.

## 3. Imagini

- Propunere: API-ul acceptă un număr și o dimensiune limitate de imagini per anunț. Verifică semnătura fișierului și dimensiunile decodate, apoi redimensionează și recodifică fără metadate. Păstrează doar rezultatul, cu nume generat. Pentru prima livrare, folosește o zonă dedicată pe EBS existent, cu plafon de stocare și includere în procedura de recuperare. Configurarea S3 rămâne o opțiune, condiționată de cost și aprobare.
- Teste: fișier fals, dimensiune excesivă, lipsa EXIF în rezultat, fișiere inaccesibile înaintea validării, autorizarea înlocuirii și persistența după recrearea containerului.

## Knowledge used

| Intrare | Aplicare |
|---|---|
| D-001, D-004 | React, NestJS, Prisma și migrări MySQL versionate. |
| D-003, D-025, C-002 | Autorizare în NestJS pentru administrare și audit. |
| D-023, CURRICULUM.md | Context academic configurabil și trasabil, cu surse oficiale. |
| INTERVIEW.md, REQUIREMENTS.md | Căutare, date utile despre material, oferte și imagini reale. |
| D-015, D-026 | Identitatea aprobată și ambele teme. |
| D-018 | Nu se activează resurse plătite. |

În afara etapei: rezervări, chat, schimburi circulare și notificări. Riscurile principale sunt sursele curente indisponibile, asocierea greșită între cohorte și depășirea stocării. Migrațiile vor fi aditive și importul de producție se face doar după verificarea surselor. Contractele REST se înregistrează la furnizor când planul este aprobat.
