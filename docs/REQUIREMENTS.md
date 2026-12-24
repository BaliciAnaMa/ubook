# Trasabilitatea cerințelor UBook

| Cerință | Implementare și dovadă | Stadiu |
|---|---|---|
| P64.1 · E-mail instituțional, confirmare înainte de alegerea parolei, bcrypt, sesiune, CSRF, limitarea încercărilor | [API](../API.md), [decizii D-002, D-005, D-007](agents/DECISIONS.md), [teste de integrare](../tests/auth.integration.mjs) | Hello + Login local. Domeniul real și expedierea reală se verifică separat. |
| Rolurile Student și Administrator, permisiuni server și audit | [D-003](agents/DECISIONS.md), [API](../API.md) | Atribuire controlată și verificarea permisiunii în Hello + Login. Ecranele și acțiunile administrative P64 sunt planificate. |
| REST, validare, cookie-uri, migrări, MySQL real, Docker Compose | [C-001](agents/CONTRACTS.md), [schema](../apps/api/prisma/schema.prisma), [Compose](../compose.yaml), [CI](../.github/workflows/ci.yml) | Hello + Login. Pragul de minimum șase tabele și datele reale se completează odată cu modulele P64. |
| Interfață în română, responsive, light/dark, accesibilitate | [Registru](design/registry.yaml), [interfață](../apps/web/) | Cele cinci ecrane Hello + Login. |
| CI la fiecare push, testare automată relevantă și validator | [Workflow](../.github/workflows/ci.yml) | CI pentru PR #2 a trecut cu 49 de teste (execuția 51333574385); CI pe main după integrare: [execuția 51334604555](https://github.com/BaliciAnaMa/ubook/actions/runs/51334604555). Testele P64 rămân planificate. |
| SEO/GEO · HTML public pre-randat, antet noindex și HTTP 404 | [Teste HTTP](../tests/livrare.integration.mjs) | Verificare locală pe build. |
| HTTPS stabil, deploy la merge, migrări automate, date persistente, joburi și imagini | [D-010–D-012](agents/decisions/hosting.md) | Originea oficială este `https://ubook-app.duckdns.org`, cu înregistrarea A verificată. Pagina inițială există. CD este integrat în main prin PR #2 și rămâne dezactivat. Imaginile OCI, migrările, persistența, backupul criptat, restaurarea și revenirea simulată între două imagini au trecut probele locale. Pe EC2 au trecut persistența MySQL, cele două migrări, backupul și restaurarea izolată. Imaginile GHCR sunt publice prin digest. Prima lansare, proba OIDC, livrarea Brevo și revenirea între versiuni live rămân de verificat. [Ghid](DEPLOY.md). |
| Retenția datelor expirate | [D-019](agents/DECISIONS.md), [test MySQL](../tests/auth.integration.mjs), [backup](DEPLOY.md) | Curățare și rotire implementate și testate local. |
| P64.2–3 · Anunțuri, tipuri de oferte, bibliografii | [Registru design](design/registry.yaml) | Planificat. |
| P64.4 · Lista de dorințe, job de potrivire, deduplicare și test | Registru design | Planificat. |
| P64.5–6 · Rezervare tranzacțională, test de concurență pe MySQL, predare confirmată bilateral | Registru design | Planificat. |
| P64.7–10 · Chat privat, evaluări după predare, raportări, discipline și cost mediu | Registru design, D-003 | Planificat. |
| Twist P64 · Cicluri de doi și trei studenți, confirmarea tuturor, refuz și teste automate | Registru design | Planificat. [Cercetarea](../INTERVIEW.md) fundamentează deciziile D-021 și D-022. Expirarea și anularea ulterioară sunt deschise în Q-019 și Q-020. |
| Imagini redimensionate, eliminarea EXIF și protejarea datelor personale | D-003 și registru design | Încărcarea și testele EXIF sunt planificate. |
| Input uman real: cercetare cu studenții | [INTERVIEW.md](../INTERVIEW.md) | Chestionar real, 9 răspunsuri voluntare, 8 analizate pentru Inginerie. Cerința celor trei interviuri individuale necesită confirmare sau completare (Q-018). |
| Catalog după disciplină, an și specializare, anunțuri, notificări, rezervări, chat, evaluări și schimb circular | [Trasabilitatea cercetării](../INTERVIEW.md#concluzii-și-trasabilitate) | Cerințe susținute de cercetare; implementarea și testele P64 sunt planificate. Durata și exclusivitatea rezervării sunt aprobate în D-020. |
| Programă și bibliografii oficiale | [Inventar ULBS](../CURRICULUM.md), D-023 | Documentare parțială. Matricea indică sursele și lipsurile pe cohorte. Seed-ul rămâne planificat. |
| Extensibilitate și administrarea datelor academice | [Direcția catalogului](ACADEMICS.md), D-023 | Aprobat ca direcție. Modelul, importul, filtrarea și administrarea rămân planificate. |
| Feedback după demonstrație și anunțuri reale | Dovezi viitoare | De colectat. |
| Predare, demonstrație și evidențe metodologice | `SUBMISSION.md`, `RESPONSE.md`, `AI_LOG.md` și video | Pentru evaluare. Utilizatoarea redactează personal jurnalul AI și răspunsul. |
