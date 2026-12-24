# Catalogul academic extensibil — direcție aprobată

D-023 stabilește acoperirea inițială și extensibilitatea. Diagrama relațională, cheile și contractul API rămân pentru planul de implementare. Niciun modul descris aici nu este implementat prin această documentație.

## Relații și filtrare

- Facultatea are mai multe programe. Programul și forma de studiu au o durată configurabilă. Planurile sunt distincte pe promoție și pot avea versiuni trasabile.
- O disciplină comună are o identitate academică reutilizabilă când echivalența este verificată. Asocierea cu planul păstrează denumirea și codul din sursă, anul, semestrul, creditele și contextul bibliografiei. Coincidența unui titlu nu stabilește echivalența.
- Bibliografiile se leagă de disciplina din contextul academic potrivit. Același titlu bibliografic poate fi recomandat în mai multe contexte. Materialele și anunțurile se pot asocia disciplinelor relevante.
- Catalogul se filtrează după facultate, specializare, an, semestru și disciplină. Adăugarea unei facultăți sau specializări se face prin date, fără schimbări de cod.

## Administrare și istoric

Administratorul gestionează facultăți, specializări, durate, promoții, planuri, discipline și bibliografii. Activarea și dezactivarea sunt acțiuni explicite. O entitate dezactivată nu se mai selectează pentru conținut nou, iar referințele și istoricul anunțurilor, rezervărilor și schimburilor se păstrează.

Importul viitor include previzualizare, validarea surselor și a referințelor, detectarea duplicatelor și raportarea conflictelor înainte de confirmare. Reimportul aceleiași versiuni trebuie să fie idempotent. Permisiunile și auditul urmează D-003. Structura de schimb propusă este documentată în [CURRICULUM.md](../CURRICULUM.md).

## Scenarii P64 de verificat la implementare

| Decizie | Scenarii planificate |
|---|---|
| D-020 | Rezervări incompatibile simultane pe MySQL real, durată implicită și configurată, expirare și anulare. Materialul se eliberează doar dacă nu există altă operațiune validă. |
| D-021 | Detectare de cicluri de doi și trei studenți, limită configurată, excluderea materialului indisponibil, confirmare proprie și trecerea la starea confirmată doar după acordul tuturor. |
| D-022 | Refuz înainte de acordul complet, eliberarea exclusiv a blocărilor proprii, notificarea unică a celorlalți inclusiv la reluarea unui job, existența sau absența unei alternative și confirmări noi. |
| Q-019, Q-020 | Expirare și cursă cu ultima confirmare, anulare după acordul complet sau după predare parțială. Rezultatele așteptate se stabilesc după aprobarea regulilor. |
| D-023 | Adăugare de facultate fără cod nou, durată diferită de patru ani, planuri distincte, discipline comune, import repetat, dezactivare cu păstrarea istoricului. |
