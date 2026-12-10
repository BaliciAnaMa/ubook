const root = document.documentElement;
const themeControl = document.querySelector('[data-tema-control]');
const pictures = document.querySelectorAll('[data-sigla]');
const sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
const moon = '<path d="M20.9 13.35A9 9 0 1 1 10.65 3.1a7 7 0 0 0 10.25 10.25z"/>';
function setTheme(theme) {
  root.dataset.tema = theme;
  try { localStorage.setItem('ubook-revizuire-tema', theme); } catch { /* Tema rămâne activă în această pagină. */ }
  for (const picture of pictures) picture.src = 'sigla-compacta-' + theme + '.svg';
  if (!themeControl) return;
  const label = theme === 'dark' ? 'Activează tema luminoasă' : 'Activează tema întunecată';
  themeControl.setAttribute('aria-label', label);
  themeControl.title = label;
  themeControl.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (theme === 'dark' ? sun : moon) + '</svg>';
}
let storedTheme;
try { storedTheme = localStorage.getItem('ubook-revizuire-tema'); } catch { /* Previzualizarea folosește preferința sistemului. */ }
setTheme(storedTheme === 'dark' || (!storedTheme && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light');
themeControl?.addEventListener('click', () => setTheme(root.dataset.tema === 'dark' ? 'light' : 'dark'));

function stage(name, focus = false) {
  const part = document.querySelector('[data-etapa="' + name + '"]');
  if (!part) return;
  for (const panel of document.querySelectorAll('[data-etapa]')) panel.hidden = panel !== part;
  for (const item of document.querySelectorAll('[data-pas]')) {
    if (item.dataset.pas === (['parola', 'succes'].includes(name) ? '3' : '2')) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  }
  if (focus) part.querySelector('h1')?.focus();
}
const requested = new URLSearchParams(location.search).get('stare');
if (['link', 'parola', 'succes', 'expirat', 'eroare'].includes(requested)) stage(requested);
document.querySelector('[data-confirma]')?.addEventListener('click', () => stage('parola', true));
for (const toggle of document.querySelectorAll('[data-parola]')) {
  toggle.addEventListener('click', () => {
    const input = toggle.parentElement.querySelector('input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Ascunde parola' : 'Afișează parola';
  });
}
for (const form of document.querySelectorAll('[data-form]')) {
  form.addEventListener('submit', event => {
    event.preventDefault();
    const email = form.querySelector('[type=email]');
    const pass = form.querySelector('[name=password]');
    const error = form.querySelector('[role=alert]');
    let invalid;
    let message;
    if (email && !email.validity.valid) {
      invalid = email;
      message = 'Introdu o adresă instituțională validă.';
    } else if (pass && (!pass.value || new TextEncoder().encode(pass.value).length > 72 || (form.dataset.form === 'parola' && [...pass.value].length < 15))) {
      invalid = pass;
      message = 'Verifică parola și respectă lungimea indicată.';
    }
    for (const input of form.querySelectorAll('input')) input.removeAttribute('aria-invalid');
    error.hidden = !invalid;
    if (invalid) {
      invalid.setAttribute('aria-invalid', 'true');
      error.textContent = message;
      invalid.focus();
      return;
    }
    if (form.dataset.form === 'registru') location.assign('confirmare.html');
    if (form.dataset.form === 'login') location.assign('cont.html');
    if (form.dataset.form === 'parola') stage('succes', true);
    if (form.dataset.form === 'retrimite') {
      const status = form.nextElementSibling;
      status.textContent = 'Dacă adresa poate fi confirmată, vei primi un link nou.';
      status.hidden = false;
    }
  });
}
