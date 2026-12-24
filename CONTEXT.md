# CONTEXT — vocabularul UBook

<!-- graffino-agentic:begin v1 -->
> Folosește termenii aprobați în sensul definit aici. Respectă sinonimele marcate cu `Avoid`.
<!-- graffino-agentic:end -->

UBook este proiectul individual P64 pentru studenții Facultății de Inginerie, ULBS.

## Vocabular de domeniu

- **Material de studiu** — carte, îndrumar sau alt material asociat unei discipline.
- **Anunț** — ofertă de vânzare, schimb sau oferire gratuită a unui material.
- **Listă de dorințe** — materiale căutate de student pentru care poate primi notificări de potrivire.
- **Rezervare** — alocarea temporară a unui material unui student; durata implicită este de șapte zile, configurabilă (D-020).
- **Predare** — transfer fizic în campus, cu confirmarea ambilor participanți.
- **Schimb circular** — ciclu valid de schimb între doi sau trei studenți, cu acordul tuturor; confirmarea în 24 de ore și refuzul sunt reglementate în D-021 și D-022.
- **Student / Administrator** — rolurile și limitele de acces aprobate în D-003.

## Stadiu și reluarea lucrului — 24 decembrie 2026

- Hello + Login și pregătirea publicării automate, backupului criptat și retenției au fost integrate prin PR #2, merge `2df15da`. CD rămâne dezactivat.
- Cercetarea reală Google Forms este documentată în `INTERVIEW.md`, cu opt participanți de la Inginerie și un răspuns suplimentar. Q-015–Q-017 sunt confirmate în D-020–D-022. Q-019 și Q-020 tratează expirarea și anularea ulterioară. Q-018 privește acceptarea chestionarului în locul interviurilor individuale sau completarea acestora.
- Cercetarea a fost integrată prin PR #3, merge `6251cd9`. CI pe main a trecut în execuția 51570292074.
- `CURRICULUM.md` conține sursele oficiale, exemplele verificate și structura inventarului. D-023 aprobă ISM, CALC, TI, IEDM și EA pentru cohortele active I–IV din 2026–2027. Potrivirea planurilor și fișelor rămâne parțială.
- AWS Free Plan este activ, cu 89,7446 USD la 24 decembrie, expirare la 9 iunie 2027, EC2 pornit, EBS criptat și SSM online. HTTPS pe Elastic IP răspunde 200. DuckDNS răspunde NXDOMAIN. Providerul GitHub OIDC, documentul SSM dedicat și environmentul GitHub `productie` sunt de configurat după aprobare.
- Pentru publicare, următorii pași sunt rezervarea DuckDNS pe Elastic IP, verificarea expeditorului Brevo Free și păstrarea cheii în configurația protejată, apoi aprobarea configurării environmentului GitHub, OIDC și SSM și aprobarea separată a activării CD. Catalogul, anunțurile, chatul și twist-ul sunt planificate.
- Feedbackul după demonstrație, anunțurile reale și AI_LOG redactat personal rămân de completat. Nu sunt autorizate modificări de infrastructură în această etapă.

## Reluare — domeniul oficial și pregătirea CD

- Originea oficială este `https://ubook-app.duckdns.org` (D-016, Q-013). DNS răspunde cu Elastic IP-ul existent. Configurația Caddy și originea din workflow au fost actualizate în ramura `chore/domeniu-si-cd`. Verificarea publică TLS rămâne după aplicarea configurației pe server.
- GitHub environment `productie` este limitat la `main`. Providerul OIDC, rolul `UBook-Publicare` și documentul regional `UBook-Lansare`, versiunea 1, există. Variabilele de referință ale environmentului sunt configurate. Validarea federării live rămâne de efectuat. Comutatoarele CD și publicarea GHCR rămân inactive.
- AWS Free Plan este activ, cu 89,7446 USD la verificare. Alerta standard de 25 USD așteaptă destinatarul notificărilor. Agentul SSM este online, dar probele Run Command pentru inventarierea Caddy au returnat `AccessDenied`. Diagnosticarea accesului, validarea și preluarea controlată a configurației Caddy sunt următorul pas înainte de verificarea TLS.
- Brevo Free și cheia restricționată există conform utilizatoarei. Urmează verificarea expeditorului, introducerea securizată a cheii și proba controlată înainte de pilot. Detaliile și ordinea pregătirii sunt în [planul de publicare](docs/PLAN-PREGATIRE-PUBLICARE.md).

## Reluare — după integrarea domeniului oficial

- PR #5 a fost integrat prin merge `bc086ee`. Originea aprobată rămâne `https://ubook-app.duckdns.org`. Configurația Caddy validată local se află în `deploy/ec2/Caddyfile`. După reautentificare, configurația Caddy a fost validată și reîncărcată pe instanța existentă. Domeniul răspunde 200 prin HTTPS, cu certificat Let’s Encrypt valabil până la 24 martie 2027. HTTP pe domeniu redirecționează 308 către HTTPS. IP-ul prin HTTPS redirecționează 301 către domeniul oficial. HTTP pe IP trece mai întâi prin HTTPS pe IP. Datele Caddy rămân pe EBS. Copia de revenire este `/opt/ubook/Caddyfile.inainte-domeniu.KjxLsI`.
- AWS Free Plan rămâne activ, cu 109,7446 USD la ultima verificare. Bugetul standard de 25 USD brut lunar există, cu alerte la 75% și 90%, fără acțiuni automate. Destinatarul este configurat exclusiv în AWS.
- SSM Agent este online. CloudTrail arată apeluri SendCommand acceptate, dar invocarea pentru instanță raportează AccessDenied înainte de pornirea pluginului. Simularea IAM de identitate permite SendCommand, iar profilul EC2 are AmazonSSMManagedInstanceCore. După reautentificarea aceluiași profil, proba SSM și actualizarea Caddy au reușit. Cauza exactă a refuzului anterior rămâne neconfirmată.
- Expeditorul Brevo este verificat conform utilizatoarei. Introducerea cheii se face personal pe server, într-o sesiune interactivă fără capturarea intrării, în fișierul protejat root. Urmează un mesaj de probă către o adresă controlată și verificarea mesajului brut pentru date personale. Înregistrările reale rămân închise.
- Pentru validarea CD, adaugă o probă manuală de identitate în același workflow și environment înainte de activare. Proba verifică audiența și subiectul efectiv, identitatea STS și citirea Free Plan, fără comandă de lansare. Verifică separat permisiunile SSM pozitive și negative și accesul anonim la manifestele GHCR după publicarea aprobată. Păstrează comutatoarele dezactivate până la aprobare.

## Reluare — pregătirea primei lansări

- CI [51578125321](https://github.com/BaliciAnaMa/ubook/actions/runs/51578125321) și jobul de imagini [51579401720](https://github.com/BaliciAnaMa/ubook/actions/runs/51579401720) au trecut. Imaginile publice GHCR au fost confirmate anonim prin digest și descărcate pe EC2. Jobul de lansare a fost omis.
- MySQL 8.4.13 este sănătos pe EBS, fără port public. O probă sintetică a supraviețuit repornirii, apoi a fost eliminată. Cele două migrări Prisma au trecut. Backupul criptat de după migrare a trecut verificarea și restaurarea într-un container izolat. Pagina statică este încă publică.
- Fișierele de operare și configurația root 0600 există pe server, cu expeditorul verificat configurat și transportul dezactivat. Urmează introducerea cheii Brevo de către utilizatoare, proba OIDC în workflow-ul autorizat, proba de livrare și validarea condițiilor de activare. Lista pilot este goală. Documentul SSM v1 și politica de resurse au fost verificate în citire.
