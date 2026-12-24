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

## Reluare — proba OIDC

Proba manuală din `.github/workflows/cd.yml` este limitată la `main` și environmentul `productie`. După integrare rulează `gh workflow run cd.yml --ref main` și verifică în execuția manuală `proba-oidc=success`, `imagini=skipped` și `lansare=skipped`. Cheia Brevo se introduce separat de către utilizatoare pe server. Activarea lansării nu face parte din probă.

## Reluare — rezultat probă OIDC și Brevo

- PR #7 a fost integrat prin `deadc3f`. Proba OIDC manuală [51581604986](https://github.com/BaliciAnaMa/ubook/actions/runs/51581604986) a asumat rolul UBook-Publicare și a verificat AWS Free activ. Joburile de imagini și lansare au fost omise de execuția manuală.
- Cheia Brevo este prezentă în fișierul protejat root 0600. Proba tranzacțională a răspuns HTTP 401, cheie respinsă, fără expediere. Următorul pas: verifică sau înlocuiește cheia din același cont cu expeditorul verificat, apoi repetă proba. Transportul și înscrierea publică rămân dezactivate. Acest rezultat inițial a fost depășit de proba cu cheia înlocuită descrisă mai jos. Pentru fluxul complet este necesară o adresă instituțională controlată, introdusă numai în allowlist.


## Reluare — prima lansare live

- Prima lansare automată [51582476663](https://github.com/BaliciAnaMa/ubook/actions/runs/51582476663) a trecut după [CI 51581601944](https://github.com/BaliciAnaMa/ubook/actions/runs/51581601944) și proba [OIDC 51581604986](https://github.com/BaliciAnaMa/ubook/actions/runs/51581604986).
- React, Caddy, NestJS și MySQL sunt disponibile prin originea oficială. Health a răspuns 200 cu status ok. Au trecut testele HTTP pentru pre-randare, canonical, noindex și 404, redirecționarea IP și refuzul autentificării neautorizate. Transportul e-mail este dezactivat, iar allowlist-ul este gol.
- Brevo a acceptat o probă la expeditorul verificat după înlocuirea cheii. Urmează confirmarea primirii și verificarea absenței informațiilor personale nedorite în mesaj. Numai după aceste verificări și introducerea unei adrese instituționale controlate se activează transportul pentru pilot și se verifică fluxul complet de cont.
