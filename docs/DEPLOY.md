# Publicarea UBook

## Stadiu și aprobare

Configurația candidată se află în `deploy/production/` și `.github/workflows/cd.yml`. Instanța existentă servește versiunea live din PR #9. Integrarea candidatului beta în main poate declanșa publicarea automată și necesită aprobare. Bugetul personal este 0 lei (D-018).

## Pregătire

1. Verifică planul AWS activ, soldul, instanța, montarea EBS, spațiul disponibil, memoria și disponibilitatea SSM. Folosește profilul `ubook-proiect` și regiunea `eu-north-1`. Comanda `aws login --profile ubook-proiect --region eu-north-1` deschide autentificarea în browser, dacă este necesară reautentificarea.
2. Domeniul oficial `ubook-app.duckdns.org` este rezervat și are înregistrarea A `56.228.150.245`. Caddy servește aplicația pe acest hostname. Accesul prin IP redirecționează la hostname.
3. În Brevo Free, adaugă expeditorul UBook și verifică adresa autorizată. Creează o cheie restricționată pentru e-mail tranzacțional, introdu-o exclusiv în configurația protejată de pe server. Verifică dezactivarea urmăririi linkurilor de confirmare și primirea efectivă în căsuța autorizată.
4. Configurează pe instanță directorul protejat `/opt/ubook/productie` cu fișierele Compose și scripturile aprobate. Creează directoarele persistente mysql, caddy/data, caddy/config, backups și imagini sub volumul montat `/srv/ubook-data`. Directorul `/etc/ubook` trebuie protejat cu mod 0700. Configurația `/etc/ubook/productie.env` și cheia backupului `/etc/ubook/backup.passphrase` trebuie să aparțină root, cu mod 0600. Păstrează cheia separat de copia exportată.
5. Configurează GitHub environment `productie`, restricționat la main. După verificarea subiectului OIDC exact, compus din prefixul imutabil al repository-ului, environmentul `productie` și `workflow_ref` pentru `.github/workflows/cd.yml@refs/heads/main`, configurează providerul, rolul limitat și documentul SSM din `deploy/aws/`. Verifică versiunea SSM Agent și versiunea documentului. Permisiunile sunt limitate la document, instanță, citirea stării execuției și a Free Plan.

## Configurație protejată

Completează `APP_HOST=ubook-app.duckdns.org`, `UBOOK_PUBLIC_IP=56.228.150.245`, `MYSQL_IMAGE` cu imaginea MySQL 8.4 verificată prin digest, `MYSQL_DATABASE=ubook_db`, utilizatorul local al aplicației, parole MySQL distincte, `DATABASE_URL` cu gazda mysql și `SESSION_SECRET` aleator. Poți configura separat `MIGRATION_DATABASE_URL` dacă folosești un utilizator pentru migrări. Specifică `CADDY_STATIC_COMPOSE` cu calea existentă a paginii statice.

Pentru pilot pornește cu `MAIL_TRANSPORT=disabled` și lista `REGISTRATION_PILOT_EMAILS` goală. După confirmarea condițiilor și a expeditorului, configurează `MAIL_TRANSPORT=brevo`, `BREVO_API_KEY`, `MAIL_FROM` și numai adrese pilot autorizate. Compose fixează domeniul ulbsibiu.ro. Parolele, cheia Brevo și adresele pilot rămân în configurația protejată.

## CI și CD

CI păstrează workflow-ul existent. CD ascultă `workflow_run` pentru CI finalizat cu succes în urma unui push pe main. Verifică repository-ul și commitul curent, construiește imagini GHCR pentru x86-64, apoi folosește digesturile. Niciun secret de producție nu intră în build.

Variabila GitHub `CD_PUBLICARE_IMAGINI` permite publicarea imaginilor după aprobare. Confirmă vizibilitatea publică a pachetelor GHCR. După configurarea environmentului și verificarea `UBOOK_AWS_ROLE_ARN`, `UBOOK_INSTANCE_ID` și `UBOOK_SSM_DOCUMENT_VERSION`, variabila `CD_AUTOMAT_ACTIV` permite etapa de lansare, cu aprobare separată. Înaintea SSM, workflow-ul verifică planul FREE activ și soldul pozitiv.

## Operare pe instanță

După aprobarea și configurarea efectivă, scriptul de lansare primește două digesturi SHA-256, API și web:

```bash
sudo /opt/ubook/productie/lansare.sh sha256:<DIGEST_API> sha256:<DIGEST_WEB>
```

Scriptul verifică volumul și capacitatea înainte de descărcare: minimum 3 GiB pe discul Docker, 1 GiB pe volumul de date și 512 MiB memorie disponibilă. Acestea sunt praguri operaționale conservatoare pentru prima versiune. Verifică manual și volumele viitoare. Scriptul validează Compose și Caddy, descarcă imaginile, pornește MySQL, creează și validează o copie criptată pereche MySQL–imagini, apoi aplică migrările. Pentru CD, migrațiile trebuie să fie compatibile cu versiunea activă cât timp aceasta poate primi scrieri. Migrațiile incompatibile necesită o fereastră de mentenanță și o restaurare verificată, cu aprobare distinctă. La prima lansare pornește Caddy al aplicației după oprirea Caddy static. Verifică public sănătatea API. La eșec, oprește containerele API și Caddy candidate, iar CD raportează eroarea. În cazul eșecului inițial încearcă repornirea paginii statice.

După o lansare validată, pornirea și oprirea se fac cu manifestul activ:

```bash
cd /opt/ubook/productie
sudo docker compose --env-file /etc/ubook/productie.env --env-file activa.env up -d
sudo docker compose --env-file /etc/ubook/productie.env --env-file activa.env stop
sudo docker compose --env-file /etc/ubook/productie.env --env-file activa.env ps
```

Verifică `https://ubook-app.duckdns.org/api/health`, certificatul, redirecționarea și porturile. MySQL rămâne în rețeaua internă.

## Backup și recuperare

```bash
sudo /opt/ubook/productie/backup.sh creeaza-pereche
sudo /opt/ubook/productie/backup.sh verifica /srv/ubook-data/backups/<COPIE.tar.gpg>
sudo /opt/ubook/productie/backup.sh restaureaza-test /srv/ubook-data/backups/<COPIE.tar.gpg>
```

Backupul și restaurarea folosesc același lock cu deploy și rollback. Backupul logic este comprimat și criptat AES256 prin GPG. Verificarea include SHA-256, decriptarea și integritatea arhivei. Restaurarea de test folosește un container MySQL izolat și verifică tabelele necesare. Pe t3.small măsoară memoria și spațiul înaintea lansării unei a doua instanțe MySQL. Pentru proba premergătoare beta folosește un mediu izolat local, fără acces la baza live.

Exportul de pe EC2 rămâne de verificat: transferă exclusiv copia criptată și suma SHA-256, printr-un canal administrativ SSM autorizat, într-un director local protejat în afara repository-ului. Verifică suma și decriptarea local. Păstrează separat cheia.

Dacă migrarea este compatibilă înapoi, revenirea explicită la manifestul precedent se face astfel:

```bash
sudo /opt/ubook/productie/revenire.sh confirma-schema-compatibila anterioara
```

Dacă o lansare nouă a eșuat și manifestul activ rămas este ultima versiune bună, folosește `confirma-schema-compatibila activa`. Pentru scheme incompatibile, evaluează recuperarea datelor și pierderile de scrieri înainte de aprobarea unei restaurări reale. Restaurarea de test nu modifică baza de producție. Q-014 aprobată: API-ul curăță datele de autentificare expirate la pornire și o dată pe oră în producție. Contoarele sunt păstrate cel puțin pe durata ferestrei maxime de o oră. Istoricul administrativ rămâne separat. După restaurarea de test și exportul local verificat, rulează `sudo /opt/ubook/productie/backup.sh roteste /srv/ubook-data/backups/<COPIE.tar.gpg> confirma-restore-si-export` pentru a elimina perechile mai vechi de șapte zile, păstrând copia verificată. Repetă operația după fiecare backup verificat și exportat.

## Cost și verificări de acceptare

În AWS Budgets configurează numai buget standard de 25 USD brut, cu praguri 75% și 90%, după confirmarea gratuității. Introdu adresa de notificare direct în consola AWS. Monitorizează soldul separat.

Dovezile în producție rămase sunt migrațiile, persistența, exportul și restaurarea unei copii, revenirea cu schemă compatibilă, CI/CD, HTTPS cu numele public și reînnoirea, health check, livrarea reală, înscrierea pilot, autentificarea, deconectarea, rolurile și accesul evaluatorului. Consemnează rezultatele efective în REQUIREMENTS.

## Dovezi locale din 23 decembrie 2026

- Docker Desktop 29.9.2, Node.js 22.24.0, MySQL 8.4 și Mailpit au funcționat în proiectul local dedicat `ubook-local-verificare`. Portul local MySQL a fost 33306.
- Cele două migrări s-au aplicat pe o bază sintetică nouă. Ulterior, comanda de migrare din imaginea API a confirmat că schema era la zi.
- Au trecut 15 teste de integrare MySQL, inclusiv retenția și acțiunea administrativă. La cinci autentificări concurente pentru adrese diferite, cu IP comun, p95 a fost 654 ms în mediul local. Confirmarea performanței pe EC2 rămâne dependentă de lansarea autorizată.
- Imaginile locale API și web s-au construit. Dimensiunile raportate de Docker au fost aproximativ 843 MB și 92 MB. Verificarea spațiului și a memoriei EC2 înainte de lansare rămâne necesară. Configurația Caddy 2.11.9 din imagine a trecut validarea.
- Trei conturi sintetice au rămas în MySQL după restart. Backupul criptat a fost creat, decriptat pentru verificare, restaurat într-un container izolat și copiat într-un director local separat. Proba a reutilizat scriptul de backup cu adaptarea căilor și a verificării proprietarului la mediul local. Am corectat directorul GPG utilizat.
- Proba de rollback a folosit două imagini API cu digesturi diferite, create local din aceeași versiune funcțională, un Caddy HTTP de laborator și MySQL sintetic. Scriptul de revenire, cu adaptările locale ale Compose, portului și lock-ului, a schimbat imaginea, a inversat manifestele și a păstrat health check-ul funcțional. Nu există încă două versiuni istorice publicate ale aplicației pentru o probă de revenire după o migrare reală.
- Free Plan a fost confirmat activ cu 90,38 USD credit. Reautentificarea a restabilit accesul EC2 pentru citirea Elastic IP. GitHub CLI a confirmat accesul la repository.

În total au trecut 46 de teste: 18 unitare, 15 MySQL, două Chromium, trei HTTP/SEO, patru de politică CD și patru de configurare/backup. Lint, build, ledger-lint și git diff --check au trecut. Auditul npm a raportat zero vulnerabilități cunoscute, iar imaginea API conține mysql2 3.25.0. Copia sintetică exportată a fost verificată și păstrată local în afara repository-ului.

Activarea CD și verificarea live a serviciilor rămân în așteptarea aprobării.

## Review independent înainte de integrare

Citirea EC2 a confirmat 1905 MiB RAM total, 1388 MiB disponibili, 12 GiB liberi pe discul sistemului și 13 GiB pe EBS. Docker ocupa 185,2 MB pentru două imagini. Păstrează numai digesturile UBook necesare și efectuează curățarea versiunilor ieșite din uz după verificarea manifestelor active și precedente. Nu folosi curățarea globală Docker.


## Stadiul pregătirii domeniului oficial

Environmentul `productie` acceptă ramura `main`. Rolul `UBook-Publicare` și documentul `UBook-Lansare` v1 sunt configurate cu referințele în environment. Validarea federării live este necesară înainte de activare. SSM Agent era online la verificare, însă comenzile de inventariere din sesiunea administrativă au întors `AccessDenied`. Aplicarea configurației Caddy și probele HTTPS pentru hostname depind de rezolvarea accesului. Verificările izolate anterioare ale persistenței, migrării, backupului și restaurării rămân evidențele locale. Contul folosește AWS Free Plan. Bugetul standard așteaptă destinatarul notificărilor.

## Probă manuală OIDC înainte de activare

Workflow-ul `cd.yml` poate fi declanșat prin `gh workflow run cd.yml --ref main` după integrarea probei. Jobul `proba-oidc` rulează în environmentul `productie`, verifică identitatea STS asumată și confirmă Free Plan activ cu sold pozitiv. Executarea manuală omite joburile de imagini și lansare. Proba nu execută nicio comandă SSM.


## Prima lansare automată

[CI pe main](https://github.com/BaliciAnaMa/ubook/actions/runs/51581601944), [proba manuală OIDC](https://github.com/BaliciAnaMa/ubook/actions/runs/51581604986) și [lansarea automată](https://github.com/BaliciAnaMa/ubook/actions/runs/51582476663) au trecut. Jobul manual a omis imaginile și lansarea. Execuția automată a publicat imaginile și a lansat versiunea prin documentul SSM dedicat.

Originea oficială a răspuns HTTPS 200. Health a verificat API și MySQL. Au trecut probele de canonical, HTML public, noindex, 404, redirecționare de la Elastic IP, cookie CSRF Secure și refuzul autentificării fără cont sau sesiune. Lista pilot este goală și transportul aplicației rămâne dezactivat.

Mesajul de probă trimis separat din EC2 a fost acceptat de Brevo cu HTTP 201 după înlocuirea cheii. Primirea, conținutul și fluxul real de confirmare rămân de verificat înaintea pilotului. Detaliile de persistență, backup și restaurare pre-lansare sunt consemnate în PR #6.

## Înscriere instituțională după pilot

După migrarea cotei, `REGISTRATION_MODE=pilot` rămâne valoarea implicită și folosește lista protejată existentă. Păstrează lista ca opțiune de revenire. Modul `institutional` cere Brevo și verifică domeniul exact `ulbsibiu.ro`. Modificările se fac în configurația root 0600. Fișierul Compose al versiunii de pe instanță trebuie să transmită variabilele noi înainte de recrearea API-ului. Verifică starea API și confirmă valoarea modului fără a afișa configurația completă.

`REGISTRATION_EMAIL_LIMIT` poate fi cel mult 240. `BREVO_RESERVED_SENDS` reprezintă limita rezervată celorlalte trimiteri din același cont, implicit 60. Plafonul UBook este minimul dintre valoarea configurată și diferența până la 300. Confirmă volumul celorlalte trimiteri înainte de activare. Cota locală este comună între înscriere și retrimitere, se verifică în MySQL și rezervă trimiterile cu rezultat incert. La epuizare se răspunde cu 429 și se păstrează linkurile deja emise. Revenirea se face setând `REGISTRATION_MODE=pilot` și recreând numai API-ul.

## Cont Administrator dedicat

După publicarea versiunii cu CLI și instalarea scriptului root 0700 `deploy/production/admin-cont.sh` lângă scripturile aprobate de pe instanță, operatorul autorizat folosește o sesiune interactivă fără capturarea intrării:

- `sudo /opt/ubook/productie/admin-cont.sh creeaza` cere adresa și parola nouă prin prompturi ascunse.
- `sudo /opt/ubook/productie/admin-cont.sh recupereaza` stabilește o parolă nouă pentru un cont Administrator existent și revocă sesiunile lui. Operatorul verifică identitatea titularului înainte de recuperare.
- Numai după autentificarea reușită în noul cont și confirmarea utilizatoarei, `sudo /opt/ubook/productie/admin-cont.sh retrogradeaza` trece contul pilot la Student. Păstrează o sesiune activă în contul dedicat în timpul acestei operațiuni.

Toate operațiunile sunt auditate. Parolele au minimum 15 caractere și maximum 72 de octeți UTF-8. Adresele și parolele se introduc la prompt, fără parametri în comandă ori trimitere în conversație. Adresa externă nu permite înscrierea publică.

## Imagini ale anunțurilor pe EBS

Candidatul montează `/srv/ubook-data/imagini` în API, la `/app/imagini`. Înainte de lansare, verifică montarea EBS cu `mountpoint -q /srv/ubook-data`, apoi creează directorul cu `sudo install -d -o 1000 -g 1000 -m 0700 /srv/ubook-data/imagini`. Compose refuză să creeze implicit calea pe discul de sistem. MySQL păstrează referința și dimensiunile imaginilor.

Sunt acceptate până la cinci imagini per anunț, de cel mult 5 MiB fiecare și 24 megapixeli. API-ul decodează JPEG, PNG și WebP static, aplică orientarea, redimensionează la cel mult 1600 pixeli pe latura lungă și reencodează WebP fără metadatele originale. Plafonul configurat este 1 GiB, cu minimum 1 GiB liber rezervat pe volum.

`creeaza-pereche` oprește temporar API-ul activ, salvează dump-ul MySQL și exact fișierele menționate în MySQL, apoi repornește API-ul și în caz de eroare. Evită scrierile manuale și operațiunile administrative pe durata ferestrei de backup. Copia folosește un singur fișier criptat GPG cu un index al imaginilor și un fișier SHA-256 separat. Dacă un fișier lipsește sau are altă dimensiune, copierea eșuează înainte de migrare. Spațiul de lucru temporar are mod 0700 pe volumul EBS și este șters la terminare. Rezervă în avans spațiu pentru dump-ul comprimat și arhiva criptată.

`restaureaza-test` validează copia, extrage imaginile într-un director nou și încarcă MySQL într-un container fără rețea sau porturi. Compară indexul imaginilor restaurate cu referințele recitite din MySQL și curăță resursele temporare. Copiile istorice `.sql.gz.gpg` rămân lizibile și restaurabile prin aceleași comenzi. Revenirea la imaginile precedente ale containerelor cere confirmarea compatibilității schemei. Restaurarea unei copii în serviciul activ necesită o operațiune de recuperare separată și aprobată.

Procedura automată din SSM execută scripturile deja instalate pe EC2. Înainte de integrarea versiunii beta, operatorul instalează scripturile verificate, inclusiv `copie-pereche.py`, Compose și Caddyfile, verifică Python 3 și directorul de imagini pe EBS și trece înscrierile în regim pilot. Lista pilotului se configurează direct pe instanță doar cu adrese autorizate. Menține Brevo activ pentru mesajele de confirmare și păstrează cheile și configurația locală în afara Git. Fără aceste verificări, integrarea în main poate declanșa un deploy în configurația anterioară.

### Dovada probei beta

Proba locală a folosit `backup.sh` cu directoarele, cheia temporară și verificarea montării adaptate laboratorului. Sursa și destinația au rulat MySQL 8.4 în containere separate fără rețea. Comenzile `creeaza-pereche`, `verifica` și `restaureaza-test` au trecut. Fișierul WebP referit a rămas identic octet cu octet, iar fișierul orfan a fost exclus. Verificarea a comparat referințele extrase din copia pereche cu tabela recitită după restaurare. Serviciul sursă a fost repornit. Proba și curățarea au folosit exclusiv resurse locale temporare.

Pentru aprobarea lansării verifică pe instanță montarea, spațiul Docker și EBS și memoria disponibilă. AWS CLI confirmă starea de inventar (EC2 pornită, SSM online și două volume gp3 criptate), iar capacitatea liberă și configurația efectivă a pilotului se verifică dintr-o sesiune administrativă autorizată, fără afișarea valorilor protejate.
