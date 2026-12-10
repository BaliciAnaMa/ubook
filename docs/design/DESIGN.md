# DESIGN — UBook

<!-- graffino-agentic:begin v1 -->
## Procedură
- Deschide intrarea DS- din `registry.yaml` înainte de a planifica un ecran.
- Pregătește mockup-ul în `mocks/<DS-id>.html` cu starea `draft`.
- Cere aprobarea mockup-ului înainte de implementare. Actualizează starea la `approved` după confirmare.
- Verifică temele, dimensiunile, tastatura, stările și consistența componentelor. Folosește tokenurile aprobate.
- După implementare, înregistrează sursa și capturile light și dark, apoi actualizează starea la `implemented`.
- Propune schimbările de tokenuri înainte de a le aplica.
<!-- graffino-agentic:end -->

## Sursă
Deciziile D-008 și D-009 din [registru](../agents/DECISIONS.md) și tokenurile pentru prototipuri din [ubook.css](mocks/ubook.css).
Fișierele HTML se deschid din directorul local. Navigarea și feedbackul sunt simulări pentru revizuire.

## Tokenuri

| Rol | Light | Dark |
|---|---|---|
| Fundal | `#F4F6F5` | `#131C22` |
| Suprafață | `#FFFFFF` | `#1D2A31` |
| Suprafață secundară | `#E5ECEE` | `#293A44` |
| Text | `#1D2E36` | `#EFF5F6` |
| Text secundar | `#465760` | `#BDCBD1` |
| Acțiune și text | `#2E5568` / `#FFFFFF` | `#A9CDE0` / `#131C22` |
| Contur interactiv | `#72838B` | `#7B8E98` |
| Separator | `#D5E0E2` | `#3D505A` |
| Focus | `#2E5568` | `#A9CDE0` |
| Eroare / succes | `#A12639` / `#1F664B` | `#FFB4BE` / `#A2DABB` |
| Placeholder | `#465760` | `#BDCBD1` |
| Vânzare, fundal / text | `#F3E8D0` / `#604B27` | `#443823` / `#F5DDB1` |
| Schimb, fundal / text | `#EEE4EE` / `#583D5B` | `#423448` / `#EED8F2` |
| Gratuit, fundal / text | `#E1EEE7` / `#2B5140` | `#273E36` / `#C4EAD6` |
| Fundal dialog | `#131C2299` | `#131C2299` |

- Bricolage Grotesque pentru titluri și Atkinson Hyperlegible Next pentru interfață.
- Corp de 16 px la 1,5. Titlu principal între 32 și 44 px.
- Spațiere de 4, 8, 12, 16, 24, 32, 48 și 64 px. Lățime maximă de 440 px pentru formulare și 1120 px pentru conținut.
- Controale de minimum 44 px. Iconițe Lucide de 20 px în controale și 24 px în navigare.
- Raze de 8 px la controale și 12 px la carduri. Borduri de 1 px. Umbre discrete doar pentru elemente suprapuse.
- Focus de 2 px la 2 px distanță. Tranziții de maximum 150 ms, eliminate când utilizatorul cere mișcare redusă.

## Revizuire inițială
Verifică navigarea la 320 px și la zoom, ordinea focusului, afișarea ambelor teme și etichetele în română. Stările folosesc text și culoare. Formularele din mockup folosesc câmpuri de probă și feedback simulat.

## Revizuirea celor șapte ecrane
Mockup-urile au fost aprobate la 9 decembrie 2026 în paleta C, „Totul în cerneală”. Ecranele administrative rămân planificate.
- Pagina publică prezintă exemple, iar accesul la catalogul studentului trece prin autentificare.
- Formularul are prioritate pe telefon. Instrucțiunile de test și selectoarele de stare sunt în zona „Instrumente mockup”.
- Catalogul afișează filtre compacte pe telefon și actualizează rezultatele din exemple. Prețurile se aliniază la baza cardurilor pentru comparație.
- Copertele sunt ilustrații demonstrative. La revizuirea aplicației, testează și fotografii reale cu formate și calități diferite.
- Verifică cu studenți dacă termenul „Wishlist” este înțeles. „Lista de dorințe” rămâne o opțiune pentru validarea de produs.
- Revizuiește pe telefoane reale câte filtre se folosesc simultan. Dacă utilizatorii pierd contextul la revenirea în listă, încearcă rezumatul filtrelor active lângă numărul de rezultate.

## Comparația cromatică
[Previzualizarea paletelor](mocks/palete-ubook.html) păstrează cele trei variante comparate. Varianta C, „Totul în cerneală”, este paleta aprobată și folosită de cele șapte mockup-uri. Ilustrațiile de copertă au culori proprii, distincte de tokenurile folosite pentru interfață.

În mockup-urile de flux, etichetele de ofertă folosesc text și iconițe, filtrarea de pe telefon este pliabilă, iar indicatorii de eroare ai formularelor trimit la un mesaj în română. Legăturile pe pagină și meniul de profil fac accesibile scurtăturile fără a adăuga ecrane.

## Interfața Administratorului
Ecranele administrative din registru aplică D-003 și folosesc paleta, sigla, tipografia, focusul și stările UBook. Pe desktop, meniul lateral grupează conturile studenților, anunțurile, raportările, disciplinele, bibliografiile și istoricul. Pe telefon, navigarea laterală devine pliabilă. Listele au căutare, filtre, tabele cu antete clare și acțiuni cu denumiri explicite. Acțiunile care schimbă starea cer consemnarea motivului. Detaliul unei raportări poate afișa mesajul transmis explicit ca dovadă. Conversația rămâne accesibilă doar participanților. Fiecare ecran administrativ va avea un mockup aprobat înainte de implementare.

## Acoperirea interfeței P64

| Cerință | Ecrane din registru |
|---|---|
| Acces exclusiv prin e-mail instituțional | `DS-ubook-register`, `DS-ubook-confirm`, `DS-ubook-login` |
| Anunțuri și imagini | `DS-ubook-listing-editor`, `DS-ubook-explore`, `DS-ubook-detail` |
| Discipline, bibliografie și cost mediu | `DS-ubook-subjects`, `DS-ubook-subject` |
| Listă de dorințe și notificări | `DS-ubook-wishlist`, `DS-ubook-notifications` |
| Rezervare și predare confirmată bilateral | `DS-ubook-reservations` |
| Chat privat, evaluări și raportări | `DS-ubook-messages`, `DS-ubook-ratings`, `DS-ubook-report` |
| Schimburi circulare de doi și trei studenți, confirmate unanim | `DS-ubook-exchanges`, `DS-ubook-exchange-detail` |
| Administrare conform D-003 | `DS-ubook-admin-students`, `DS-ubook-admin-listings`, `DS-ubook-admin-reports`, `DS-ubook-admin-subjects`, `DS-ubook-admin-bibliography`, `DS-ubook-admin-audit` |

Registrul acoperă suprafețele de interfață, inclusiv notificările generate de job și starea rezervărilor concurente. Deduplicarea, garanția tranzacțională, redimensionarea, eliminarea EXIF, protecția datelor și configurarea facultății, a lungimii maxime a schimbului și a duratei rezervării rămân cerințe de implementare și verificare. Testele, interviurile, programa verificată, anunțurile reale și feedbackul sunt dovezi distincte de design. Un ecran cu `design_ref: null` este planificat și va primi mockup înainte de implementare.

## Revizuirea Hello + Login · aprobată

[Previzualizarea de revizuire](mocks/revizuire/index.html) reunește cinci ecrane și include alegerea parolei în pagina de confirmare. Selectorul de temă permite examinarea acelorași componente în ambele variante. [Variantele siglei](mocks/revizuire/sigla.html) includ sigla completă, sigla compactă și faviconul.

| Rol | Light | Dark |
|---|---|---|
| Fundal și suprafață | `#F8F6F0` / `#FFFDFA` | `#121D2B` / `#1B2B3D` |
| Text și text secundar | `#172A3E` / `#46596B` | `#F3F6FF` / `#BAC7DB` |
| Acțiune principală și text | `#204E6B` / `#FFFFFF` | `#B8DAFA` / `#102A40` |
| Albastru, salvie, caisă | `#E0EDF5`, `#E2EEE1`, `#F5E3D0` | `#253E55`, `#28443B`, `#50372A` |
| Focus și contur | `#11659A` / `#75899A` | `#9BDCFF` / `#8295AC` |

Controalele au o zonă de apăsare de minimum 44 px în formulare. Macheta portabilă folosește fonturi de sistem. Implementarea va reutiliza tipografia locală Bricolage Grotesque și Atkinson Hyperlegible Next. Registrul consemnează aprobarea din 10 decembrie 2026.
