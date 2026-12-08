---
name: plan
description: Planifică schimbarea înainte de editare și cere aprobarea utilizatorului.
---
<!-- graffino-agentic:begin v1 -->

# /plan

Livrează un plan pe care utilizatorul îl poate aproba, ajusta sau respinge.

## 1. Încărcare
1. Verifică ramura și fișierele modificate. Urmează regula de sincronizare din `AGENTS.md`.
2. Citește `AGENTS.md`, `CONTEXT.md` și registrele. Pentru structură, citește și `ARCHITECTURE.md`.
3. Citește cel mai apropiat exemplu din cod și identifică ce poți reutiliza.

Pentru părți independente ale unui plan mare, folosește un agent `planner` pentru
fiecare parte și reunește planurile. Agenții lucrează în regim de citire.

## 2. Acoperire
Grupează întrebările care schimbă rezultatul într-un singur mesaj. Consemnează
necunoscutele nerezolvate ca intrări Q- și scoate din plan lucrul care depinde de ele.

## 3. Plan
```text
# Plan — <titlu>

## Dimensiune
S | M | L — <motiv>

## Abordare
<ce se schimbă, codul reutilizat, motivele pentru dependențe sau abstracții noi>

## Fișiere
| Acțiune | Cale | Schimbare |

## Teste
| Nr. | Comportament | Test (fișier și tip) | Verificare manuală și motiv |

## Ordinea lucrărilor
<un builder sau părți independente cu fișierele atribuite fiecăruia>

## Riscuri
<ce poate eșua, cum revii și ce este greu de inversat>

## În afara planului
<ce rămâne în afara cererii>

## Knowledge used
| Intrare | Ce spune | Cum se aplică | Răspuns |
|---|---|---|---|
| <ID> | <regulă sau întrebare> | <legătura cu planul> | confirm / wrong / outdated / answered |

### Intrări luate în calcul
<intrare și motivul pentru care planul nu se bazează pe ea>

### Presupuneri
<presupunere care devine întrebare sau propunere după confirmare>
```

Dacă planul schimbă un contract, indică fișierele de pe ambele părți sau explică de
ce una rămâne nemodificată. Grupează intrările deja confirmate și neschimbate.
Prezintă în detaliu intrările noi, neconfirmate sau semnalate.

## Modulul de echipă
Când `AGENTS.md` conține `Team workflow`, cere ID-ul ticket-ului, citește ticket-ul,
părintele și comentariile. Scrie planul în `docs/agents/tasks/<ticket>/PLAN.md`.
Indică ramura de integrare, tichetele acoperite, responsabilitățile și verificările
în secțiunea de context din `OVERVIEW.md`.

## 4. Aprobare
Prezintă planul și cere decizia utilizatorului. Transformă răspunsurile `wrong`
și `outdated` în propuneri. Actualizează întrebările cu răspunsul utilizatorului.
Adaugă data în `Confirmed` pentru intrările confirmate și rulează validatorul.
Așteaptă aprobarea înainte de implementare.
<!-- graffino-agentic:end -->
