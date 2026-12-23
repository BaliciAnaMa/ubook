# Trasabilitatea cerințelor UBook

| Cerință | Implementare și dovadă | Stadiu |
|---|---|---|
| P64.1 · E-mail instituțional, confirmare înainte de alegerea parolei, bcrypt, sesiune, CSRF, limitarea încercărilor | [API](../API.md), [decizii D-002, D-005, D-007](agents/DECISIONS.md), [teste de integrare](../tests/auth.integration.mjs) | Hello + Login local. Domeniul real și expedierea reală se verifică separat. |
| Rolurile Student și Administrator, permisiuni server și audit | [D-003](agents/DECISIONS.md), [API](../API.md) | Atribuire controlată și verificarea permisiunii în Hello + Login. Ecranele și acțiunile administrative P64 sunt planificate. |
| REST, validare, cookie-uri, migrări, MySQL real, Docker Compose | [C-001](agents/CONTRACTS.md), [schema](../apps/api/prisma/schema.prisma), [Compose](../compose.yaml), [CI](../.github/workflows/ci.yml) | Hello + Login. Pragul de minimum șase tabele și datele reale se completează odată cu modulele P64. |
| Interfață în română, responsive, light/dark, accesibilitate | [Registru](design/registry.yaml), [interfață](../apps/web/) | Cele cinci ecrane Hello + Login. |
| CI la fiecare push, testare automată relevantă și validator | [Workflow](../.github/workflows/ci.yml) | CI pe main a trecut pentru Hello + Login (execuția 48572480715, 31 teste). Testele P64 rămân planificate. |
| SEO/GEO · HTML public pre-randat, antet noindex și HTTP 404 | [Teste HTTP](../tests/livrare.integration.mjs) | Verificare locală pe build. |
| HTTPS stabil, deploy la merge, migrări automate, date persistente, joburi și imagini | [D-010–D-012](agents/decisions/hosting.md) | Pagina inițială există. CD este pregătit local. Imaginile OCI, migrările, persistența, backupul criptat, restaurarea și revenirea simulată între două imagini au trecut probele locale. Activarea și probele în producție rămân de efectuat. [Ghid](DEPLOY.md). |
| Retenția datelor expirate | [D-019](agents/DECISIONS.md), [test MySQL](../tests/auth.integration.mjs), [backup](DEPLOY.md) | Curățare și rotire implementate și testate local. |
| P64.2–3 · Anunțuri, tipuri de oferte, bibliografii | [Registru design](design/registry.yaml) | Planificat. |
| P64.4 · Lista de dorințe, job de potrivire, deduplicare și test | Registru design | Planificat. |
| P64.5–6 · Rezervare tranzacțională, test de concurență pe MySQL, predare confirmată bilateral | Registru design | Planificat. |
| P64.7–10 · Chat privat, evaluări după predare, raportări, discipline și cost mediu | Registru design, D-003 | Planificat. |
| Twist P64 · Cicluri de doi și trei studenți, confirmarea tuturor, refuz și teste automate | Registru design | Planificat. Regula de refuz depinde de interviurile reale. |
| Imagini redimensionate, eliminarea EXIF și protejarea datelor personale | D-003 și registru design | Încărcarea și testele EXIF sunt planificate. |
| Interviuri, feedback, programă, bibliografii, seed și anunțuri reale | Surse universitare și informații colectate de la studenți | În așteptarea datelor reale și a acordului participanților. |
| Predare, demonstrație și evidențe metodologice | `SUBMISSION.md`, `RESPONSE.md`, `AI_LOG.md` și video | Pentru evaluare. Utilizatoarea redactează personal jurnalul AI și răspunsul. |
