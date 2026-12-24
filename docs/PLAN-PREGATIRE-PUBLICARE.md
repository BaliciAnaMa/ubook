# Plan — Domeniul oficial și pregătirea publicării UBook

Stare: plan aprobat, utilizat în etapa build. Dimensiune L, cu efecte în GitHub și AWS. Ramură: chore/domeniu-si-cd.

## Punct de reluare

DNS pentru ubook-app.duckdns.org a răspuns cu A 56.228.150.245. HTTPS pentru hostname a eșuat la negocierea TLS înainte de configurare. AWS Free Plan este activ, cu 89,7446 USD credit la verificare. EC2 rulează în Stockholm și SSM Agent 3.3.4793.0 este online. Lista providerilor OIDC și cea a documentelor SSM proprii sunt goale. GitHub nu are environment configurat. Ambele nume de imagini GHCR au refuzat accesul anonim la token. Acest răspuns nu confirmă existența pachetelor. Configurările Brevo Free și ale cheii restricționate au fost comunicate de utilizatoare, iar verificarea expeditorului și livrarea rămân deschise.

## Schimbări, în ordine

1. Scrie întâi teste pentru originea unică, redirecționarea IP, antetele de indexare, configurația SSM și restricțiile OIDC. Actualizează apoi .github/workflows/cd.yml, configurațiile de producție și testele din deploy/production/ și tests/deploy/. Reutilizează APP_HOST pentru originea API, confirmarea prin e-mail și Caddy. Verifică build-ul cu PUBLIC_ORIGIN identic pentru canonical și Open Graph. Confirmă cookie-urile de producție și refuzul originii vechi. Păstrează rutele și payloadurile C-001, consumate de apps/web/src/api.ts.
2. Configurează HTTPS pentru pagina statică existentă pe hostname, folosind același EC2 și aceleași volume. Salvează și validează configurația Caddy înainte de aplicare. Verifică certificatul public, HTTP către HTTPS, redirecționarea de la IP și persistența certificatului. Verifică reînnoirea automată configurată și urmărește ulterior emiterea efectivă a unui certificat reînnoit.
3. Configurează environmentul productie limitat explicit la main. Inventariază consumatorii OIDC înainte de modificarea șablonului de subiect, care se aplică repository-ului. Verifică subiectul efectiv cu ID-urile imutabile, environmentul și workflow_ref pentru cd.yml pe main, fără afișarea JWT. Leagă rolul IAM numai de subiectul exact și audiența sts.amazonaws.com. Creează documentul UBook-Lansare cu două digesturi verificate, fără execuție în această etapă. Restricționează SendCommand la document și instanță. Limitează interogarea stării și Free Plan la regiunile necesare. Verifică refuzul pentru alt document și altă instanță prin simulare. Menține dezactivate ambele variabile de activare.
4. Verifică publicarea OCI și accesul GHCR după aprobare explicită pentru prima publicare a pachetelor. În această etapă verifică build-ul local și probele izolate MySQL cu migrare, persistență, backup criptat, restaurare și revenire. Pe EC2 confirmă montarea și permisiunile fără a rula lansarea aplicației. Verifică rețeaua de producție și mapările, astfel încât doar Caddy să primească trafic public. Verifică AWS Budgets standard și notificările gratuite fără rapoarte, acțiuni bugetare ori SNS.
5. Pregătește introducerea de către utilizatoare direct pe server, printr-o sesiune SSM interactivă autorizată, cu intrare fără ecou, istoric și logare a conținutului dezactivate pentru operațiunea sensibilă. Configurația /etc/ubook/productie.env aparține root și are mod 0600. Cheia nu este transmisă prin parametri SSM, argumente de proces ori GitHub. Inițial păstrează MAIL_TRANSPORT=disabled și lista pilot goală. După verificarea expeditorului și aprobarea probei, trimite un singur mesaj controlat spre căsuța utilizatoarei, fără înregistrare publică. Verifică expeditorul efectiv, mesajul brut, antetele, legăturile și lipsa adresei fizice sau a altor date personale nedorite.
6. Actualizează README.md, CONTEXT.md, docs/DEPLOY.md, REQUIREMENTS și registrele Graffino. Rulează validatorul cu --fix și fără, git diff --check, testele afectate și review-ul. Creează commit și PR cu CI la push și pull_request. Prezintă rezultatele pentru aprobarea integrării.

## Knowledge used

| Intrare | Regula aplicată | Aplicare |
|---|---|---|
| D-012 | Pagina statică și Elastic IP existent | Punct de pornire pentru HTTPS nominal |
| D-016, Q-013 | Domeniul vechi și procedura OIDC | Actualizare controlată a originii, închiderea întrebării cu rezultatul DNS |
| C-001 | Contractul REST Hello + Login | Aceleași rute, cu originea oficială în proces, confirmări și browser |
| D-017 | Brevo Free și pilot limitat | Probă controlată, Mailpit local, conturi reale închise |
| D-018, D-019 | Buget zero, persistență și retenție | Verificări fără servicii plătite și recuperare izolată |

## Riscuri și criterii de ieșire

Emiterea certificatului depinde de DNS și de accesibilitatea Caddy. Configurația statică anterioară este punctul de revenire. Șablonul OIDC este global la nivel de repository și se aplică după inventariere și validare. Un expeditor Brevo neautentificat poate fi înlocuit sau respins. Verificarea expeditorului prin cod și autentificarea domeniului sunt operațiuni distincte. Activarea CD rămâne separată și cere CI verde, verificarea rolului OIDC, imagini publice accesibile prin digest, SSM verificat, HTTPS valid și verificări de backup. Pilotul real cere și validarea mesajului primit și a condițiilor de confidențialitate.
