# Arhitectură — UBook

<!-- graffino-agentic:begin v1 -->
> Actualizează această pagină când se schimbă structura. Folosește codul ca sursă.
<!-- graffino-agentic:end -->

## Prezentare
Repository-ul conține aplicațiile React și NestJS, fluxul de lucru pentru agenți și registrul proiectului.
Deciziile de arhitectură și publicare sunt în [registrul Graffino](DECISIONS.md). Aspectele care mai necesită confirmare sunt în [întrebările deschise](OPEN-QUESTIONS.md).

## Componente
| Componentă | Cale | Rol |
|---|---|---|
| Interfață | `apps/web/` | Ecranele Hello + Login și consumul contractului C-001 |
| API | `apps/api/` | Sesiuni, confirmări, roluri și starea bazei de date |
| Servicii locale și CI | `compose.yaml`, `.github/workflows/ci.yml` | MySQL 8.4 persistent local, căsuță Mailpit și verificări automate |
| Fluxul agenților | `.claude/` | Planifică și aplică lucrările aprobate |
| Registrul proiectului | `docs/agents/` | Păstrează decizii, tipare, contracte și întrebări |

## Flux de date
Browserul folosește căi relative `/api`. În dezvoltare Vite redirecționează aceste cereri către NestJS. API-ul validează datele și originea, apoi accesează MySQL prin Prisma.

## Stare și stocare
MySQL păstrează conturile, hash-urile sesiunilor și ale tokenurilor de confirmare, contoarele limitelor și istoricul atribuirii rolului Administrator. Schema și migrațiile sunt în `apps/api/prisma/`.

## Configurare
Pornirea și variabilele locale sunt descrise în [README.md](../../README.md).

## Build, deploy și rulare
Găzduirea este planificată pe AWS EC2 conform D-010. Contul AWS Free Plan are, conform utilizatoarei, 100 USD credit disponibil și valabilitate maximă până la 9 iunie 2027. Regiunea indicată este Europe (Stockholm), `eu-north-1`. Configurația EC2 și publicarea inițială sunt aprobate în D-011 și D-012.

### Configurația EC2 pentru UBook

Configurația EC2 aprobată este aplicată pentru pagina statică. Eligibilitatea și alocarea IP-ului au fost verificate prin AWS CLI. Detaliile instanței sunt consemnate în secțiunea despre publicarea activă.

- Pornește de la `t3.small` On-Demand, Ubuntu Server 24.04 LTS x86-64, 2 vCPU și 2 GiB RAM. Folosește modul CPU Standard pentru un consum previzibil. Monitorizează RAM, CPU, stocarea, latența și consumul de credite înainte de validarea capacității pentru toate funcționalitățile.
- Alternativa `t4g.small` reduce tariful și are aceeași memorie. Folosește-o după validarea imaginilor Linux ARM64 și a dependențelor native, inclusiv bcrypt și procesarea imaginilor.
- Caddy servește pagina statică pe IPv4-ul aprobat. În etapa Hello + login, Caddy va servi build-ul React și va transmite `/api` către NestJS. MySQL va rula în Docker Compose. Păstrează datele certificatelor Caddy pe disc.
- Alocă orientativ 16 GiB EBS gp3 pentru sistem și 14 GiB EBS gp3 separat, criptat, pentru `ubook_db`. Montează volumul de date înainte de pornire. Păstrează-l la înlocuirea instanței și verifică restaurarea dintr-un backup MySQL criptat. O instanță unică poate avea întreruperi de mentenanță.
- S3 Standard privat în aceeași regiune este propus pentru etapa imaginilor. Activează blocarea accesului public și criptarea SSE-S3. Backendul prelucrează imaginile și elimină EXIF. Permite accesul prin URL de citire cu expirare numai după autorizare. Rolul instanței primește acces la prefixele necesare.
- Folosește IMDSv2 și roluri IAM cu permisiuni minime. MySQL rămâne pe rețeaua internă, cu un port de administrare disponibil doar pe loopback pentru MySQL Workbench prin Session Manager. Administrarea nu participă la publicarea site-ului.
- GitHub Actions verifică fiecare push. După merge în `main`, CI construiește imaginea de producție etichetată cu SHA-ul commitului. Deploy-ul obține credențiale temporare prin OIDC și pornește comanda autorizată de Systems Manager. Verifică formatul efectiv al claim-ului OIDC pentru repository-ul redenumit.
- Deploy-ul rulează o singură dată pe versiune, aplică migrările înaintea pornirii și verifică `/api/health` prin HTTPS. Păstrează imaginea anterioară pentru revenirea aplicației și tratează separat compatibilitatea migrărilor cu versiunea anterioară.
- Urmărește manual soldul și expirarea în consola AWS. Reperul de monitorizare este de 25 USD brut lunar, conform D-012.
- Folosește Free Plan pentru validarea infrastructurii cu date sintetice. AWS descrie planul ca destinat evaluării și recomandă evitarea datelor sensibile. Confirmă planul aplicabil înainte de a accepta date reale ale studenților. Păstrează exclusiv Free Plan și folosește doar resurse acoperite de credit. Dacă o cerință depășește planul, oprește configurarea și reevaluează. Planifică exportul datelor înainte de expirare sau de epuizarea creditului.

#### Estimare orientativă de listă, înainte de credite

| Componentă | Ipoteză lunară | USD |
|---|---|---:|
| EC2 `t3.small` | 730 ore × 0,0216 USD/oră | 15,77 |
| IPv4 public | 730 ore × 0,005 USD/oră | 3,65 |
| EBS gp3 | 30 GiB × 0,0836 USD/GiB-lună | 2,51 |
| S3 Standard | 5 GB, 1.000 scrieri și 10.000 citiri | 0,12 |
| Backup | Rezervă orientativă, dependentă de volumul reținut | 0,50 |
| **Total** | Trafic redus în cota de transfer aplicabilă | **22,55** |

Alternativa ARM64 ar costa aproximativ 19,34 USD/lună, în aceleași condiții. Pentru 43 de zile de funcționare, estimarea este de circa 32 USD pentru x86-64 sau 27 USD pentru ARM64. Nu include cumpărarea unui domeniu, TVA sau trafic peste cotă. Pentru ambele opțiuni, creditul de 100 USD se poate termina înainte de termenul maxim. Confirmă tarifele, configurația eligibilă și acoperirea creditelor în consolă înainte de activare.

Surse: [Eligibilitate EC2 și EBS](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html) · [Tarife Stockholm](https://vmprices.com/aws/eu-north-1/) · [IPv4](https://aws.amazon.com/vpc/pricing/) · [S3 Stockholm](https://costfluent.com/tools/storage/aws/eu-north-1) · [Transfer EC2](https://aws.amazon.com/ec2/pricing/on-demand/) · [Termenii AWS Free Tier](https://aws.amazon.com/free/terms/) · [OIDC GitHub](https://docs.github.com/en/actions/reference/security/oidc) · [Systems Manager Run Command](https://docs.aws.amazon.com/systems-manager/latest/userguide/run-command.html)

## Limite
Consemnează interfețele aplicației în [CONTRACTS.md](CONTRACTS.md) pe măsură ce le definești.

### Denumirea bazei MySQL
Baza de date a aplicației se va numi `ubook_db`.

### Plan Graffino — Pagină publică HTTPS pe EC2

Planul are dimensiune M. Configurația EC2 din D-011 este aprobată. Crearea infrastructurii și publicarea paginii au fost aprobate și sunt consemnate în D-012. Monitorizarea creditelor se face manual.

#### Abordare și resurse

Reutilizează VPC-ul implicit confirmat în Stockholm, după verificarea subnetului și a rutei către internet. Creează un grup de securitate, un rol EC2 și un profil de instanță pentru Systems Manager, o instanță și două volume EBS gp3 criptate. Alocă un singur Elastic IP și asociază-l instanței. Păstrează volumul de date la terminarea instanței. Verifică din nou imaginea Canonical eligibilă înainte de lansare. La verificarea inițială, AMI-ul din Stockholm a fost `ami-086cdc5fb4423be9f`.

Caddy servește o pagină statică în română, inspirată de mockup-ul aprobat pentru pagina publică. Pentru primul URL, propun certificatul IP Let's Encrypt cu profilul ACME `shortlived`, verificat din exterior. Adresa rămâne stabilă cât timp păstrăm Elastic IP. Un domeniu deja disponibil poate fi asociat ulterior printr-o înregistrare A și automatizarea HTTPS din Caddy.

#### Comenzi și succesiune după aprobare

| Etapă | Comenzi | Rol |
|---|---|---|
| Verificări | `aws freetier get-account-plan-state`, `aws ec2 describe-subnets`, `aws ec2 describe-route-tables`, `aws ec2 describe-images` | Confirmă din nou planul FREE, creditul, subnetul public, ruta și AMI-ul. Pentru EC2, folosește profilul `ubook-proiect` și regiunea `eu-north-1`. |
| IAM | `aws iam create-role`, `attach-role-policy`, `create-instance-profile`, `add-role-to-instance-profile` | Creează rolul cu încredere pentru EC2 și atașează numai `AmazonSSMManagedInstanceCore` pentru prima etapă. Așteaptă propagarea profilului înainte de lansare. |
| Rețea | `aws ec2 create-security-group`, `authorize-security-group-ingress` | Permite conexiunile publice TCP 80/443. Accesul administrativ se face prin SSM, iar MySQL rămâne în rețeaua internă. |
| Instanță și discuri | `aws ec2 run-instances`, `wait instance-status-ok`, `describe-volumes` | Lansează instanța cu `--credit-specification CpuCredits=standard`, IMDSv2 obligatoriu și mapări EBS criptate. Refolosește un token de idempotență la o reluare ambiguă. |
| IP și administrare | `aws ec2 allocate-address --domain vpc`, `associate-address`, `aws ssm describe-instance-information`, `start-session` | Fixează adresa publică și confirmă că agentul SSM este online. IP-ul public al subnetului trebuie să permită agentului ieșirea prin HTTPS după asociere. |
| Pregătire pe instanță | `apt-get update`, `apt-get install docker-ce docker-ce-cli containerd.io docker-compose-plugin`, `docker compose version` | După adăugarea depozitului oficial Docker pentru Ubuntu, instalează motorul și pluginul Compose. Confirmă că serviciul Docker pornește după repornire. |
| Pagină HTTPS | `lsblk`, `findmnt`, `docker compose config`, `docker compose up -d caddy`, `curl --fail https://<IPv4>/` | Identifică volumul, montează-l după UUID și păstrează certificatul Caddy pe disc. Pornește pagina statică în Compose și testează din exterior certificatul și conținutul. |
| Livrarea aplicației | GitHub Actions, OIDC, `aws ssm send-command` și `get-command-invocation` | În etapa Hello + login, CI verifică aplicația pe MySQL real. După merge în `main`, deploy-ul aprobat aplică migrările și verifică `/api/health`. Rolul OIDC este distinct de rolul instanței și va fi aprobat înainte de creare. |

#### Fișiere și verificări

| Acțiune | Cale propusă | Schimbare |
|---|---|---|
| Adaugă după aprobarea planului | `deploy/ec2/compose.yaml`, `deploy/ec2/Caddyfile` | Configurează Caddy, datele persistente și profilul ACME pentru IPv4. |
| Adaugă după aprobarea planului | `deploy/ec2/public/index.html` | Pagină statică de prezentare UBook cu textele aprobate pentru pagina publică. |
| Documentează după lansare | `docs/agents/ARCHITECTURE.md` | Consemnează URL-ul, procedura de rulare și rezultatele, fără credențiale. |

Verifică din exterior răspunsul HTTP și redirecționarea către HTTPS, certificatul pentru IP, porturile deschise și accesul prin SSM. Verifică portul 3306 închis din internet, criptarea și dimensiunea volumelor, retenția volumului de date și disponibilitatea după repornire. Monitorizează CPU și creditele CPU în EC2, memoria cu `free -h`, stocarea cu `df -h` și soldul cu `aws freetier get-account-plan-state` înainte de validarea capacității. Pentru pagina statică, aceste verificări înlocuiesc temporar verificarea API și a autentificării reale.

#### Cost și riscuri

Costul de listă pentru 730 ore este 15,77 USD EC2, 2,51 USD EBS și 3,65 USD IPv4, adică **21,93 USD/lună**, înainte de credite, backup, taxe și trafic care depășește cota. Elastic IP costă 0,005 USD/oră și când este alocat fără asociere. Cota observată este 5, cu 0 adrese alocate. API-ul Free Tier nu a returnat o ofertă pentru IPv4, deci estimarea păstrează tariful integral. Păstrează o singură adresă și urmărește soldul.

Reperul de 25 USD pe lună se urmărește manual în consola AWS. În această etapă nu se creează un buget AWS Budgets sau notificări prin e-mail. Creditul poate expira înainte de 9 iunie 2027 dacă soldul se epuizează.

Certificatul IP este de scurtă durată, așa că verifică și reînnoirea automată. Dacă emiterea eșuează, diagnostichează ACME și porturile, apoi propune o alternativă DNS înainte de a schimba URL-ul. Dacă creditul sau Free Plan blochează o opțiune, oprește lansarea. La repetarea unei operațiuni întrerupte, verifică ce resurse există înainte de a crea altele.

În afara primei publicări rămân S3, conturile reale, React și NestJS în producție, pornirea MySQL, migrările și rolul GitHub OIDC. Acestea aparțin planului Hello + login sau modulelor ulterioare.

#### Knowledge used

| Intrare | Cum se aplică | Răspuns |
|---|---|---|
| D-001, D-004 și D-006 | Ghidează etapa Hello + login ulterioară și contractul de sănătate. | confirmate anterior |
| D-008 și D-009 | Ghidează identitatea paginii publice. | confirmate anterior |
| D-010, D-011 și D-012 | Stabilesc furnizorul, configurația tehnică și publicarea inițială. | confirmate anterior |
| Q-011 | Elastic IP este alocat, tariful integral este inclus în estimare și HTTPS a fost verificat. | răspuns consemnat |

[Tarife IPv4](https://aws.amazon.com/vpc/pricing/) · [Elastic IP](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/elastic-ip-addresses-eip.html) · [Certificate IP Let's Encrypt](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability) · [Profiluri ACME în Caddy](https://caddyserver.com/docs/caddyfile/directives/tls) · [Tarife AWS Budgets](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/)

### Publicarea inițială activă

Pagina statică UBook este publicată la [https://56.228.150.245/](https://56.228.150.245/). Configurația se aplică pe AWS Free Plan în Stockholm, cu un singur IPv4 static. Estimarea inițială rămâne 21,93 USD/lună la tarif de listă, cu monitorizare manuală a creditului.

| Resursă | Configurație aplicată |
|---|---|
| Instanță `ubook-web` | `t3.small` On-Demand, CPU Credits Standard, Ubuntu 24.04 LTS x86-64, IMDSv2 obligatoriu |
| Stocare | EBS gp3 criptat, 16 GiB pentru sistem și 14 GiB pentru date, montat în `/srv/ubook-data`. Volumul de date se păstrează la terminarea instanței. |
| Acces web | Grupul `ubook-public-web` permite TCP 80/443 IPv4. MySQL nu este pornit și portul 3306 nu este public. |
| Acces administrativ | Rolul și profilul `ubook-ec2-ssm` permit administrarea prin Systems Manager. |
| Site și certificat | Caddy rulează din `/opt/ubook` prin Docker Compose. Stocarea certificatului și a configurării Caddy este pe volumul de date. |

Fișierele sursă sunt în [deploy/ec2](../../deploy/ec2/). Prin Systems Manager, `findmnt --mountpoint /srv/ubook-data` verifică montarea, iar `cd /opt/ubook && docker compose ps` verifică starea containerului. Sistemul pornește Docker după montarea volumului. `docker compose logs caddy` arată emiterea certificatului și informațiile de reînnoire. Din exterior, verifică `curl --fail https://56.228.150.245/` fără dezactivarea validării TLS.

Certificatul inițial Let's Encrypt include IPv4-ul în SAN și expiră pe 16 decembrie 2026 la 13:01, ora României. Caddy are întreținerea automată activă și a primit informații ACME de reînnoire pentru 13 decembrie, între 03:55 și 07:06, ora României. Prima rotație programată rămâne de observat prin schimbarea seriei certificatului după acea fereastră.

Verificarea din 9 decembrie a confirmat răspunsul HTTPS 200 cu validare TLS, redirecționarea HTTP 308 și accesul prin SSM. Conținutul public coincide cu fișierul local. La repornirea controlată, volumul s-a remontat și Caddy a revenit automat. HTTPS a răspuns din nou cu 200, iar jurnalul a confirmat reluarea întreținerii certificatelor. AWS raporta încă planul `FREE` activ și 100 USD credit la ultima citire. Consumul poate apărea ulterior în consolă.

#### Actualizarea Caddy la 2.11.9

La 9 decembrie 2026, imaginea Caddy a fost actualizată de la `2.11.7-alpine` la `2.11.9-alpine`, conform [remedierilor publicate de Caddy](https://github.com/caddyserver/caddy/releases/tag/v2.11.9). Prin Systems Manager, imaginea a fost descărcată și configurația validată înainte de înlocuirea containerului. Configurația Compose de pe server coincide cu fișierul local.

După actualizare, instanța a păstrat aceeași alocare Elastic IP și aceleași volume EBS criptate. Volumul de date a rămas montat cu același UUID și certificatul Let's Encrypt are aceeași serie și același IPv4 în SAN. HTTPS răspunde cu 200, HTTP redirecționează cu 308, iar Caddy a reluat întreținerea automată a certificatului. Prima rotație programată rămâne de observat.
