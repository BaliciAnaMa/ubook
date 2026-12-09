# AGENTS.md — UBook

<!-- graffino-agentic:begin v1 -->
## Cum lucrăm

**Înainte de lucru:** Verifică ramura și fișierele modificate. Când ramura are un upstream,
rulează `git fetch --all --prune`, apoi `git pull --ff-only`. Oprește-te dacă istoricul a
divergat sau dacă există modificări necomise făcute de altcineva.

**Citește întotdeauna:** `docs/agents/DECISIONS.md`, `docs/agents/PATTERNS.md`,
`docs/agents/CONTRACTS.md`, `docs/agents/OPEN-QUESTIONS.md` și `CONTEXT.md`.

**Citește la nevoie:**

| Când | Ce citești |
|---|---|
| Te bazezi pe o intrare | Intrarea sau fișierul tematic din `docs/agents/<kind>/` |
| Schimbi structura | `docs/agents/ARCHITECTURE.md` |
| Explici cod vechi sau o decizie anterioară | `docs/agents/DECISIONS-SUPERSEDED.md` și `docs/agents/PATTERNS-SUPERSEDED.md` |

**Flux:** Pentru schimbări de mai mult de câteva linii sau care implică o alegere de
proiectare, folosește `/plan`. Aplică planul aprobat cu `/build`. Pentru remedieri
mici, treci direct la lucru și scrie întâi testele unde există o suită de teste.

### Aprobări
- Adaugă tipare `candidate`, consemnează întrebări deschise și corectează greșeli de
  redactare, linkuri sau căi. Consemnează numai răspunsurile date de utilizator.
- Dacă dovezile susțin un răspuns, scrie-l în `Proposed answer`. Păstrează starea
  `investigating` până la confirmarea utilizatorului.
- Propune și așteaptă aprobarea înainte de a adăuga o decizie, de a modifica,
  înlocui sau șterge o intrare aprobată, de a promova un tipar sau de a contrazice o intrare:

```text
PROPOSAL: <add-decision | change | supersede | promote | delete>
- Existing: <ID și regula existentă sau none>
- Proposed: <regula propusă>
- Why now: <ce s-a schimbat>
- Impact: <fișiere care aplică regula existentă>
- If approved: <ID vechi> → superseded-by <ID nou>
```

Consultă `docs/agents/REJECTED.md` înainte de a face o propunere. Reia o propunere
respinsă doar dacă ai dovezi noi. Consemnează propunerile respinse și motivele lor.

### Reguli obligatorii
- Bazează implementarea pe intrări `approved`. Consemnează necunoscutele ca intrări Q-.
- Limitează schimbarea la cerere și reutilizează codul existent. Justifică orice
  abstracție, dependență, configurare, extensie sau refactorizare nouă.
- Scrie întâi testele când există o suită. Cere aprobarea pentru schimbarea unei
  aserțiuni existente pe care o consideri greșită.
- Păstrează secretele, parolele, tokenurile și datele personale în afara fișierelor,
  commit-urilor și jurnalelor.
- Cere aprobarea pentru push, tag, publicarea unei versiuni sau deploy.
- Când citezi lucrări anterioare, indică dacă le **reproduci** (doar pentru tipare
  `approved`) sau le folosești **pentru context**.
- Când codul și documentația diferă, semnalează diferența și actualizează documentația.
- Raportează verificările eșuate cu rezultatul lor și motivează omisiunile.

### Regulile registrului
- Păstrează câte o secvență de ID-uri pentru D-, PATTERN-, C- și Q-. Nu renumerota intrările.
- Consemnează contractul la furnizor. Consumatorii trimit la el. Propunerile de
  schimbare a unui contract indică și fișierele consumatorilor.
- Păstrează intrările înlocuite cu starea `superseded-by <ID>`. Validatorul le mută
  în registrele `*-SUPERSEDED.md`.
- După schimbarea registrului, rulează `python3 docs/agents/tools/ledger-lint.py --fix`.
  Opțiunea `--next D` afișează următorul ID de decizie.
- La confirmarea utilizatorului, adaugă `Confirmed` cu data. Elimină câmpul când editezi intrarea.
- Consemnează practicile reutilizabile ca tipare `candidate` și constrângerile ca propuneri de decizie.
<!-- graffino-agentic:end -->

## 1. Proiectul
**UBook (University Book) – Bursa studențească de cărți și materiale de studiu** este proiectul individual P64 pentru disciplina Tehnologii Web II, Facultatea de Inginerie, ULBS. Prima versiune se adresează studenților facultății.

Slogan propus: „Cărțile circulă. Cunoașterea rămâne.”

## 2. Tehnologii și comenzi
Stack-ul și comenzile aplicației rămân de stabilit.
Verifică registrul cu `python3 docs/agents/tools/ledger-lint.py`.

## 3. Structură
- `.claude/agents/` conține agenții planner și builder.
- `.claude/skills/` conține fluxurile plan și build.
- `docs/agents/` conține registrul, arhitectura și ghidul de lucru.

## 4. Reguli UBook
- Scrie în română documentația, comentariile din cod, mesajele commit-urilor și explicațiile.
- Folosește limba română pentru textele interfeței aplicației.
- Păstrează denumirile tehnice, câmpurile, identificatorii și structura fișierelor cerute de Graffino.
- Cere aprobarea explicită a utilizatorului înainte de implementarea aplicației, commit sau push.

## 5. Lansare
Ramura inițială este `main`. Găzduirea este planificată pe AWS EC2 conform D-010. Configurația instanței și procedura de deploy rămân de stabilit.

## 6. Criterii de finalizare
- Verifică registrul după modificări.
- Rulează testele, build-ul și verificările statice ale aplicației când sunt disponibile.
- Consemnează practicile noi ca tipare `candidate` și necunoscutele ca întrebări Q-.
