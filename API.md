# Contract REST pentru Hello + Login

Contractul C-001 este furnizat de `apps/api` și consumat de `apps/web/src/api.ts`. API-ul răspunde cu JSON, cu excepția operațiilor fără corp. Exemplul folosește o adresă sintetică.

| Metodă și cale | Exemplu de corp | Răspuns |
|---|---|---|
| `GET /api/health` | — | `200` cu MySQL disponibil sau `503` |
| `GET /api/auth/csrf` | — | `200 {"token":"…"}` și cookie CSRF |
| `POST /api/auth/register` | `{"email":"student@exemplu.test"}` | `202` |
| `POST /api/auth/confirm` | `{"token":"…"}` | `200` și cookie temporar, valabil 15 minute |
| `POST /api/auth/set-password` | `{"password":"O parolă lungă pentru test"}` | `200`, cont Student verificat și permisiunea temporară consumată |
| `POST /api/auth/resend` | `{"email":"student@exemplu.test"}` | `202` |
| `POST /api/auth/login` | `{"email":"student@exemplu.test","password":"O parolă lungă pentru test"}` | `200 {"email":"student@exemplu.test","role":"STUDENT"}` și cookie de sesiune |
| `GET /api/auth/session` | — | `200` cu același format sau `401` |
| `POST /api/auth/logout` | `{}` | `204` |
| `GET /api/admin/access` | — | `200` pentru Administrator, `401` fără sesiune sau `403` pentru Student |
| `GET /api/admin/dashboard` | — | `200 {"utilizatori":0,"activitate":[]}` pentru Administrator |
| `GET /api/admin/jurnal?page=1&action=CREARE_ADMINISTRATOR` | Filtrul este opțional | `200 {"intrari":[],"total":0,"pagina":1,"pagini":0}` pentru Administrator |

Pentru cererile POST, clientul trimite cookie-ul CSRF, valoarea din răspuns în antetul `X-CSRF-Token` și originea autorizată. Pentru răspunsurile de eroare, `message` conține un text în română. Stările includ `400` date invalide, `401` autentificare sau sesiune invalidă, `403` cerere sau acces refuzat și `429` limită autentificare depășită.

Inițierea înscrierii permite implicit 20 de solicitări pe IP și trei pe adresă în fereastra de o oră. Pentru adrese eligibile, răspunsul generic rămâne același dacă adresa există sau cererea a atins limita. La atingerea plafonului comun de e-mail, înscrierea și retrimiterea răspund cu `429` și un mesaj de reîncercare, fără a invalida linkul deja emis. Linkul expiră după o oră. Din momentul confirmării, utilizatorul are 15 minute să aleagă parola înainte de a solicita un link nou.

Autentificarea are o limită de cinci încercări eșuate pe pereche cont–IP în 15 minute. Limita totală pe IP pornește local de la 40 de încercări în aceeași fereastră și se poate regla prin `AUTH_IP_LIMIT`. Valoarea trebuie validată pentru rețelele partajate din campus înainte de publicare. Retrimite cel mult trei mesaje pe oră pentru aceeași adresă. Răspunsul la retrimitere este generic pentru a evita dezvăluirea existenței conturilor.

Datele de administrare sunt furnizate prin C-002. Intrările de activitate conțin numai identificator, tip de acțiune și dată ISO. Endpointurile administrative răspund cu `401` fără sesiune sau `403` pentru Student. Contul Administrator creat prin CLI se autentifică prin același endpoint, inclusiv cu o adresă externă.

### Atribuirea rolului Administrator

Operarea conturilor administrative se face din sesiunea autorizată de pe server, conform [ghidului de deploy](docs/DEPLOY.md). Formularul public nu furnizează câmp de rol.
