# UBook – Bursa studențească de cărți și materiale de studiu

„Cărțile circulă. Cunoașterea rămâne.” UBook este proiectul individual P64 pentru Tehnologii Web II, destinat inițial studenților Facultății de Inginerie, ULBS.

## Pornire locală

Ai nevoie de Node.js 22, Docker cu Compose și OpenSSL. În Ubuntu WSL, selectează versiunea instalată persistent prin `nvm use` (fișierul `.nvmrc` indică 22) și verifică motorul cu `docker version`. Pornește Docker Desktop în Windows dacă motorul lipsește. Cu imaginile și pachetele deja descărcate, pornirea durează de regulă câteva minute.

1. Copiază `.env.example` în `.env`. Generează valori distincte pentru `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` și `SESSION_SECRET` cu `openssl rand -hex 32`. Completează `DATABASE_URL` ca `mysql://ubook:<MYSQL_PASSWORD>@127.0.0.1:3306/ubook_db`. Păstrează acest fișier local.
2. Rulează `docker compose up -d --wait`, apoi `npm ci`.
3. Rulează `npm run db:migrate` și `npm run dev:api`.
4. În alt terminal rulează `npm run dev:web` și deschide [UBook local](http://localhost:5173).
5. Pentru înregistrarea locală utilizează o adresă sintetică cu domeniul `exemplu.test`. Linkul de confirmare apare în [Mailpit local](http://127.0.0.1:8025). Deschide linkul, confirmă explicit adresa, alege parola și apoi autentifică-te.

Compose păstrează baza în volumul `mysql`. `docker compose down` poate opri serviciile între sesiuni. MySQL Workbench se conectează la `127.0.0.1` pe portul `MYSQL_HOST_PORT` din `.env` (implicit 3306, alternativ 33306 dacă portul este ocupat). Actualizează același port în `DATABASE_URL`. Migrațiile gestionează schimbările de schemă.

## Arhitectură

```mermaid
flowchart LR
  Browser["Browser"] --> Web["React · Vite"]
  Web -->|/api| API["NestJS"]
  API -->|Prisma 7| DB["MySQL 8.4"]
  API --> Mail["Mailpit · dezvoltare și CI"]
```

Originea publică oficială este `https://ubook-app.duckdns.org` (D-016). Stadiul publicării este consemnat în [ghidul de deploy](docs/DEPLOY.md).

Variabilele și valorile de pornire sunt în `.env.example`. `APP_ORIGIN` este originea URL-ului din browser și este folosită la verificarea CSRF și construirea linkurilor. `INSTITUTIONAL_DOMAINS` conține domenii exacte separate prin virgulă. `MAIL_HOST`, `MAIL_PORT` și `MAIL_FROM` configurează expeditorul de test.

## Verificări și stadiu

După build, `npm run preview -w @ubook/web` servește build-ul local pe portul 4173. `node --test tests/livrare.integration.mjs` verifică HTML-ul pre-randat, rutele cu `noindex` și HTTP 404.

- `npm run lint`, `npm test` și `npm run build` verifică aplicațiile. Cu API, MySQL și Mailpit pornite, `npm run test:integration` verifică fluxul HTTP și mesajele de confirmare. Cu interfața pornită, rulează `npx playwright install chromium` și `npm run test:browser` pentru fluxul complet în Chromium.
- Pentru verificări repetate, pornește API-ul pe o bază MySQL sintetică separată cu migrațiile aplicate. Pentru suita de integrare pornește API-ul de test pe loopback cu `TRUST_PROXY=1`, astfel încât suita să poată simula IP-uri diferite. Contoarele de autentificare sunt persistente, iar mai multe rulări consecutive de la același IP pot atinge limita globală.
- Versiunea Hello + Login include pagina publică, înregistrare, confirmare, autentificare, contul protejat și deconectare. Rolul Administrator se acordă separat unui cont verificat, prin operația documentată în [API.md](API.md).
- Domeniul inițial aprobat este ulbsibiu.ro. Livrarea reală și accesul evaluatorului rămân de verificat. CI pe main a trecut. [Ghidul de publicare](docs/DEPLOY.md) descrie configurația CD pregătită local și pașii încă nevalidați în producție.
- Anunțurile, disciplinele, lista de dorințe, rezervările, predarea, conversațiile, raportările și schimburile circulare sunt urmărite în [registrul de cerințe](docs/REQUIREMENTS.md). Facultatea și programa, lungimea maximă a ciclului și durata rezervării se vor configura odată cu modulele P64.
