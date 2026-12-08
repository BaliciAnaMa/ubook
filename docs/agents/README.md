# Ghidul de lucru cu agenții

<!-- graffino-agentic:begin v1 -->
| Situație | Acțiune |
|---|---|
| Schimbare substanțială | Rulează `/plan <cerere>`. Aprobă, ajustează sau renunță la plan. |
| Plan aprobat | Rulează `/build`. Scrie întâi testele unde există o suită. |
| Remediere mică | Cere direct remedierea. |
| Decizie și dovezi | Consultă `DECISIONS.md`, apoi intrarea relevantă. |
| Practică reutilizabilă | Consultă `PATTERNS.md`. Aplică tiparele `approved`. |
| Interfață între sisteme | Consultă `CONTRACTS.md`. |
| Structură | Consultă `ARCHITECTURE.md`. |
| Necunoscute | Consultă `OPEN-QUESTIONS.md`. |
| Istoric | Consultă registrele `*-SUPERSEDED.md`. |
| Verificarea registrului | Rulează `python3 docs/agents/tools/ledger-lint.py`. |
| Actualizarea configurării | Folosește skill-ul `/graffino-agentic-code-setup`. |
| Analiza codului existent | Cere „backfill”. Revizuiește conflictele identificate. |

În plan, confirmă intrările relevante sau semnalează ce este greșit ori depășit.
Răspunde la întrebările deschise care blochează planul. Agenții cer aprobarea
înainte de a introduce decizii sau de a schimba intrări aprobate.
Vocabularul proiectului se află în `CONTEXT.md`.
<!-- graffino-agentic:end -->
