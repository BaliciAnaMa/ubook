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
| `GET /api/admin/users?q=proba&role=STUDENT&status=active&page=1` | Filtre opționale | `200` cu `items`, `total`, `page`, `pageSize`. Un cont conține `id`, `email`, `role`, `status` și `self`. |
| `PATCH /api/admin/users/:id` | `{"action":"SUSPEND","reason":"Moderare confirmată"}` sau `action: "REACTIVATE"` | `200` cu starea actuală, `404` dacă lipsește contul sau `409` dacă operația ar retrage propriul acces ori ar bloca ultimul Administrator activ. |

Pentru cererile POST, clientul trimite cookie-ul CSRF, valoarea din răspuns în antetul `X-CSRF-Token` și originea autorizată. Pentru răspunsurile de eroare, `message` conține un text în română. Stările includ `400` date invalide, `401` autentificare sau sesiune invalidă, `403` cerere sau acces refuzat și `429` limită autentificare depășită.

Inițierea înscrierii permite implicit 20 de solicitări pe IP și trei pe adresă în fereastra de o oră. Pentru adrese eligibile, răspunsul generic rămâne același dacă adresa există sau cererea a atins limita. La atingerea plafonului comun de e-mail, înscrierea și retrimiterea răspund cu `429` și un mesaj de reîncercare, fără a invalida linkul deja emis. Linkul expiră după o oră. Din momentul confirmării, utilizatorul are 15 minute să aleagă parola înainte de a solicita un link nou.

Autentificarea are o limită de cinci încercări eșuate pe pereche cont–IP în 15 minute. Limita totală pe IP pornește local de la 40 de încercări în aceeași fereastră și se poate regla prin `AUTH_IP_LIMIT`. Valoarea trebuie validată pentru rețelele partajate din campus înainte de publicare. Retrimite cel mult trei mesaje pe oră pentru aceeași adresă. Răspunsul la retrimitere este generic pentru a evita dezvăluirea existenței conturilor.

Rezumatul de pe panou păstrează identificatorul, acțiunea și data ISO. Jurnalul detaliat C-002 adaugă identificatorul autorului și al entității, unde sunt înregistrate, precum și motivul. Intrările CLI afișează rolul de operator. Niciun mesaj privat nu este inclus în răspuns. Endpointurile administrative răspund cu `401` fără sesiune sau `403` pentru Student. Contul Administrator creat prin CLI se autentifică prin același endpoint, inclusiv cu o adresă externă.

Administrarea conturilor C-011 filtrează după e-mail, rol și stare. Stările sunt `active`, `pending` (adresă neverificată) și `suspended`. Operațiile PATCH cer protecția CSRF și un motiv între 1 și 255 de caractere. O schimbare de stare revocă sesiunile afectate și devine vizibilă în jurnal în aceeași tranzacție. Reactivarea păstrează starea de verificare a adresei. Modificarea rolurilor rămâne disponibilă prin CLI.

### Atribuirea rolului Administrator

Operarea conturilor administrative se face din sesiunea autorizată de pe server, conform [ghidului de deploy](docs/DEPLOY.md). Formularul public nu furnizează câmp de rol.

## Catalog, discipline și imagini

Rutele sunt accesibile cu sesiune. Scrierile au nevoie și de antetul CSRF descris pentru autentificare.

- `GET /api/disciplines?program=ISM&year=1&semester=1&page=1` întoarce `items`, `total`, `page`, `pages`, `programs`, `faculties`, `academicPrograms` și `availableSemesters`. Poți filtra și prin `faculty` (denumire) sau `programId` (UUID). Fiecare program din `academicPrograms` are `id`, `code`, `name`, `faculty`, `studyForm` și `duration` în ani. `availableSemesters` include semestrele disponibile în facultatea, programul și anul cerute, independent de căutarea textuală și de semestrul ales.
- `GET /api/disciplines/:id` include bibliografia, anunțurile și `averagePriceCents`. Media folosește ofertele de vânzare active și nerezervate, în bani, rotunjite la cel mai apropiat ban. Fără observații prețul mediu este `null`.
- `GET /api/listings` acceptă `faculty`, `programId`, `year`, `semester` și `entryId` (poziția disciplinei în plan). Filtrele se aplică împreună, iar `programCode` rămâne disponibil pentru căutarea după cod.
- `GET /api/listings?kind=SALE&sort=price-asc&page=1` întoarce lista paginată. `GET /api/listings/:id` întoarce anunțul și indică dacă aparține studentului prin `own`. Datele de contact ale titularului lipsesc din răspuns.
- `POST /api/listings` primește, de exemplu, `{"entryId":"<id disciplină în plan>","title":"Manual","author":"","edition":"2","description":"Manual pentru laborator","condition":"GOOD","kind":"SALE","priceCents":3500}`. Răspunsul include `id`, `status`, `discipline` și `images`. Pentru `EXCHANGE` și `FREE`, transmite `priceCents: null`. Câmpul `category` acceptă `BOOK`, `COURSE`, `LAB` sau `OTHER`. Anunțurile existente sunt migrate cu `OTHER`. Catalogul acceptă `minPrice` și `maxPrice` în bani, inclusiv zero, și exclude ofertele fără preț când ai selectat un interval. Titularul își vede anunțurile la `GET /api/listings/mine`, actualizează cu `PATCH /api/listings/:id` și retrage cu `DELETE /api/listings/:id`.
- `POST /api/listings/:id/images` acceptă formular multipart cu câmpul `image`. Răspunsul conține `id`, `url`, `width`, `height`. Citirea trece prin `GET /api/images/:id`, iar eliminarea prin `DELETE /api/listings/:listingId/images/:id`.
- Administratorul citește `/api/admin/listings` și `/api/admin/disciplines`. Moderarea folosește `PATCH /api/admin/listings/:id` cu `status` și `reason`. Activarea disciplinei folosește `PATCH /api/admin/disciplines/:id` cu `active` și `reason`. Ambele păstrează istoricul acțiunilor.

## Lista de dorințe, potriviri și rezervări

- Studentul folosește `GET /api/wishlist`, `POST /api/wishlist` cu `{"entryId":"<id din plan>","keyword":"manual"}` și `DELETE /api/wishlist/:id`. Cuvântul cheie este opțional. `GET /api/notifications?page=1` întoarce `items`, `unread`, `total`, `page` și `pageSize`. `PATCH /api/notifications/:id/read` marchează o notificare proprie.
- Studentul citește numai rezervările sale, cu `GET /api/reservations`. Răspunsul include `totalActive` și plasează rezervările active înaintea istoricului. `POST /api/reservations` primește `{"listingId":"<id anunț>"}` și întoarce `id`, `status`, `role`, `expiresAt` și starea ambelor confirmări. O rezervare activă a altui coleg răspunde cu 409. Rutele `POST /api/reservations/:id/cancel` și `POST /api/reservations/:id/confirm` sunt disponibile participanților. După prima confirmare, anularea obișnuită este oprită. A doua confirmare marchează materialul predat.
- La expirarea termenului cu o singură confirmare, rezervarea este afișată ca `IN_REVIEW`, iar materialul rămâne blocat. Participantul care încă nu a confirmat primește `awaitingMyConfirmation` și `noticeUnread` în rezervare. `totalHandoverNotices` agregă notificările necitite, iar `PATCH /api/reservations/:id/notice` marchează notificarea ca citită. Aceasta este o notificare în aplicație.
- Participantul lipsă poate confirma și după termen. Oricare dintre participanți poate raporta problema prin `POST /api/reservations/:id/report` cu `{"reason":"…"}`. Administratorul poate soluționa raportarea și ridica blocarea dacă a verificat că materialul nu a fost predat. Cererea `PATCH /api/admin/reports/:id` include `{"status":"RESOLVED","resolution":"…","releaseReservation":true}`. Această eliberare este auditată și nu marchează materialul ca predat. O raportare poate fi soluționată fără schimbarea stării rezervării.

## Conversații, raportări și evaluări

- `GET /api/messages/conversations?page=1` afișează conversațiile studentului și numărul de mesaje necitite. Parametrul opțional `q` caută după titlul materialului în conversațiile proprii. Elementele listei includ `peer`, un pseudonim de conversație cu etichetă și inițiale, și `lastMessage` pentru previzualizarea ultimului mesaj. `GET /api/messages/conversations/unread` răspunde cu `{"unread":3}`. Citirile automate ale chatului nu prelungesc intervalul de inactivitate al sesiunii. `POST /api/messages/conversations` primește `{"listingId":"<id>","text":"Putem stabili o întâlnire în campus?"}` și răspunde cu `conversationId`. Pentru participanți, ruta `…/conversations/:id` permite citire și trimitere, iar `PATCH …/:id/read` primește `{"messageIds":["<id>"]}`. Răspunsul mesajului conține text, marcajul `own`, data și starea de citire.
- `POST /api/reports` acceptă ținta `LISTING` sau `OWNER`, `listingId` și `reason`. Pentru `CHAT_PEER`, studentul selectează un mesaj primit prin `messageId` și își dă acordul explicit prin `shareEvidence: true`. Administratorul citește raportările paginate prin `GET /api/admin/reports` și răspunde prin `PATCH /api/admin/reports/:id` cu `{"status":"RESOLVED","resolution":"Motivul soluției"}`. Dovada vizibilă se limitează la mesajul ales.
- `POST /api/ratings` primește `{"reservationId":"<id>","score":5}` după confirmarea bilaterală. `GET /api/ratings/:reservationId` indică `canRate` și `givenScore` pentru participant. `GET /api/ratings/listing/:listingId` afișează numai `average` și `count`.

## Schimburi circulare

`GET /api/exchanges` întoarce numai propunerile în care utilizatorul este participant. Fiecare element indică materialul dat și cel primit, numărul de acorduri, termenul și starea. `materials` și `current` permit desenarea transferurilor în ordinea ciclului fără a expune identificatorii conturilor. Răspunsul include totalul `totalPending` pentru propunerile încă la termen. `POST /api/exchanges/:id/:action` acceptă `accept`, `refuse`, `sent`, `received` și `read`. Acordul este individual. Predarea fiecărei legături necesită două confirmări, una de la cel care oferă și una de la cel care primește.

Jobul citește potriviri între materialele marcate pentru schimb și listele de dorințe și propune cicluri de cel mult trei persoane. Pentru o lungime maximă 3, explorarea pornește din (O(V \log V)) pentru sortarea participanților și poate examina (O(V \Delta^3)) căi în cel mai defavorabil caz, unde (\Delta) este numărul maxim de muchii dintr-un participant. Se admit muchii distincte cu materiale concrete. Procesarea unei runde este limitată la 2500 de muchii și 100 de candidați. Propunerile sunt serializate pe rândurile materialelor, la fel ca rezervările. Ciclul refuzat eliberează materialele și actualizează notificările celorlalți. O alternativă necesită acorduri noi.

În candidat, o propunere neconfirmată expiră la termen și eliberează materialele. Căutarea continuă periodic. Același ciclu, cu aceleași materiale și participanți, nu este retrimis automat. Anularea unanimă și disputa după prima confirmare urmează D-028. După predarea integrală, `GET /api/ratings/exchange/:id` afișează opțiunile de evaluare. `POST /api/ratings/exchange/:id/:position` primește `{"score":5}` și păstrează o singură notă per pereche de participanți și schimb.

## Configurări administrative

Numai administratorul autentificat poate citi `GET /api/admin/settings` și actualiza prin `PATCH /api/admin/settings`, cu protecție CSRF. Exemplu de actualizare: `{"reservationHours":168,"exchangeConfirmationHours":24,"exchangeMaxLength":3,"reason":"Termene implicite ale proiectului"}`. Răspunsul conține cele trei valori numerice. Motivele și modificările sunt auditate. Valorile configurate sunt persistate în MySQL. Ele se aplică operațiunilor viitoare, iar termenele deja stocate sunt păstrate.

Importul academic administrativ permite introducerea manuală a unei poziții, cu sursă HTTPS oficială ULBS și dată consultată. Operația folosește același contract de previzualizare și salvare auditată ca importul JSON. Pentru corecturi care schimbă contextul oficial al unei discipline se folosește o versiune nouă a planului și se poate dezactiva poziția veche, cu păstrarea istoricului.

### Anulare, expirare și dispute la schimb

La expirare, jobul marchează propunerea și notifică toți participanții în aplicație. Materialele redevin eligibile, iar semnătura persistentă împiedică retrimiterea aceleiași combinații. Pentru un schimb acceptat, `POST /api/exchanges/:id/cancel` înregistrează acordul participantului până la prima confirmare de predare sau primire. Anularea intră în vigoare la acord unanim. După prima confirmare, `POST /api/exchanges/:id/dispute` deschide o dispută care păstrează blocările.

Administratorul consultă `GET /api/admin/exchanges/disputes`. Răspunsul conține materialele și confirmările necesare soluționării. `POST /api/admin/exchanges/disputes/:id/resolve` primește `deliveredIds` și `reason`, marchează materialele predate definitiv și eliberează blocările celorlalte. Soluția se înregistrează în jurnal pentru fiecare material.
