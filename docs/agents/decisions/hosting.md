# Găzduire și publicare — UBook

## D-010 · Găzduire planificată pe AWS EC2
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Folosește AWS EC2 pentru găzduirea UBook după ce verifici configurația și consumul estimat al creditului AWS Free Plan. Păstrează aplicația portabilă pe furnizori compatibili cu Docker. Cere aprobarea înainte de crearea resurselor.
- **Why:** Utilizatoarea a confirmat disponibilitatea unui cont AWS Free Plan cu 100 USD credit și valabilitate maximă până la 9 iunie 2027.
- **Evidence:** Conversația proiectului din 2026-12-09, alegerea explicită a AWS EC2 și confirmarea că serverul urmează să fie creat.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-011 · Configurația EC2 aprobată pentru UBook
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Folosește `t3.small` On-Demand în `eu-north-1` cu CPU Credits Standard și Ubuntu Server 24.04 LTS x86-64. Configurează EBS gp3 criptat, cu 16 GiB pentru sistem și un volum separat de 14 GiB pentru date.
- **Rule:** Folosește Docker Compose, Caddy pentru HTTPS și Systems Manager pentru administrare. Păstrează MySQL fără acces public. Amână S3 până la etapa de încărcare a imaginilor.
- **Rule:** Rămâi exclusiv pe AWS Free Plan. Monitorizează consumul brut cu un buget lunar de 25 USD și alerte la 75% și 90%. Cere aprobarea pentru resursele suplimentare.
- **Why:** Configurația eligibilă permite publicarea unei pagini inițiale pe HTTPS și păstrează stocarea persistentă pentru etapele următoare.
- **Evidence:** Conversația proiectului din 2026-12-09 și verificările AWS CLI de citire pentru plan, instanță și imagine.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09

## D-012 · Publicarea inițială prin HTTPS pe IPv4 static
- **Status:** approved
- **Date:** 2026-12-09
- **Rule:** Publică pagina statică inițială UBook prin Caddy pe IPv4-ul Elastic IP al instanței EC2. Folosește certificatul public Let's Encrypt cu profilul ACME `shortlived` și păstrează datele Caddy pe EBS. Folosește adresa IP fără a cumpăra un domeniu.
- **Rule:** Monitorizează manual consumul creditelor în consola AWS, folosind reperul de 25 USD brut lunar. Această regulă actualizează partea despre alerte din D-011. Configurația EC2 și condiția Free Plan se aplică în continuare.
- **Why:** Pagina publică poate fi verificată înainte de livrarea autentificării. Un IPv4 static păstrează aceeași adresă după repornire.
- **Evidence:** Conversația proiectului din 2026-12-09, aprobarea planului de publicare și alegerea monitorizării manuale.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-09
