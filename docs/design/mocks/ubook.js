const root = document.documentElement;
const pageUrl = new URL(location.href);
const themeToggle = document.querySelector("[data-theme-toggle]");
const screenLinks = document.querySelectorAll('a[href^="DS-ubook-"]');
const searchForms = document.querySelectorAll("[data-nav-search]");
const themeKey = "ubook-mock-theme";
const savedKey = "ubook-mock-wishlist";

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Preferința rămâne disponibilă în pagina curentă.
  }
}

function internalUrl(path) {
  const url = new URL(path, location.href);
  url.searchParams.set("tema", root.dataset.theme === "dark" ? "intunecata" : "luminoasa");
  if (saved.size) url.searchParams.set("salvate", [...saved].join(","));
  else url.searchParams.delete("salvate");
  return url;
}

function refreshLinks() {
  screenLinks.forEach(link => { link.href = internalUrl(link.href).href; });
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  const action = theme === "dark" ? "Activează tema luminoasă" : "Activează tema întunecată";
  themeToggle.querySelector("[data-theme-label]").textContent = action;
  themeToggle.setAttribute("aria-label", action);
  refreshLinks();
}

const params = pageUrl.searchParams;
const saved = new Set((params.get("salvate") ?? readPreference(savedKey) ?? "").split(",").filter(Boolean));
const linkedTheme = params.get("tema");
const defaultTheme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
applyTheme(linkedTheme === "intunecata" ? "dark" : linkedTheme === "luminoasa" ? "light" : readPreference(themeKey) || defaultTheme);

themeToggle.addEventListener("click", () => {
  const theme = root.dataset.theme === "dark" ? "light" : "dark";
  savePreference(themeKey, theme);
  applyTheme(theme);
});

const dialog = document.querySelector("#dialog-actiune");
document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("click", () => {
    dialog.querySelector("[data-dialog-message]").textContent = button.dataset.action;
    dialog.showModal();
  });
});

searchForms.forEach(form => form.addEventListener("submit", event => {
  event.preventDefault();
  const url = internalUrl(form.action);
  url.searchParams.set("q", form.elements.q.value);
  location.href = url.href;
}));

const wishlist = [...document.querySelectorAll("[data-wishlist]")];
function renderWishlist() {
  wishlist.forEach(button => {
    const active = saved.has(button.dataset.wishlist);
    button.setAttribute("aria-pressed", String(active));
    const label = button.querySelector("[data-wishlist-label]");
    if (label) label.textContent = active ? "Elimină din lista de dorințe" : "Adaugă în lista de dorințe";
  });
}
renderWishlist();
wishlist.forEach(button => button.addEventListener("click", () => {
  const key = button.dataset.wishlist;
  if (saved.has(key)) saved.delete(key);
  else saved.add(key);
  savePreference(savedKey, [...saved].join(","));
  refreshLinks();
  document.querySelector("[data-filters]")?.dispatchEvent(new Event("input"));
}));

const password = document.querySelector("#parola");
const passwordToggle = document.querySelector("[data-password-toggle]");
passwordToggle?.addEventListener("click", () => {
  const show = password.type === "password";
  password.type = show ? "text" : "password";
  passwordToggle.toggleAttribute("data-visible", show);
  passwordToggle.setAttribute("aria-label", show ? "Ascunde parola" : "Arată parola");
});

const auth = document.querySelector("[data-demo-form]");
auth?.addEventListener("submit", event => {
  event.preventDefault();
  const button = auth.querySelector('button[type="submit"]');
  const feedback = auth.querySelector("[data-feedback]");
  const email = auth.querySelector('[type="email"]');
  const clearError = field => {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-errormessage");
  };
  const showError = (field, message) => {
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-errormessage", feedback.id);
    feedback.textContent = message;
    feedback.className = "notice error";
    field.focus();
  };
  [email, password].forEach(clearError);
  if (!email.value.trim()) {
    showError(email, "Introdu adresa de e-mail instituțională.");
    return;
  }
  if (email.validity.typeMismatch) {
    showError(email, "Introdu o adresă de e-mail validă.");
    return;
  }
  if (!password.value) {
    showError(password, "Introdu parola contului UBook.");
    return;
  }
  if (!email.value.toLowerCase().endsWith("@exemplu.test")) {
    showError(email, "Adresa nu este validă pentru probă. Verifică instrucțiunile din Instrumente mockup.");
    return;
  }
  if (new TextEncoder().encode(password.value).length > 72) {
    showError(password, "Parola depășește limita de 72 de octeți.");
    return;
  }
  button.disabled = true;
  feedback.textContent = "Se procesează…";
  feedback.className = "notice";
  setTimeout(() => { location.href = internalUrl(auth.dataset.next).href; }, 350);
});

const confirmation = document.querySelector("[data-confirm-feedback]");
const confirmationStates = {
  waiting: ["notice", "În așteptarea confirmării."],
  success: ["notice success", "Adresa a fost confirmată. Te poți autentifica."],
  expired: ["notice error", "Linkul a expirat. Cere un link nou de confirmare."],
  error: ["notice error", "Mesajul nu a putut fi trimis. Încearcă din nou."]
};
function showConfirmation(state) {
  const [style, message] = confirmationStates[state];
  confirmation.className = style + " confirm-status";
  confirmation.textContent = message;
  const login = document.querySelector("[data-confirm-login]");
  resend.hidden = state === "success";
  resend.classList.toggle("primary", state === "expired" || state === "error");
  login.classList.toggle("primary", state === "success");
}
document.querySelectorAll("[data-confirm]").forEach(button => {
  button.addEventListener("click", () => showConfirmation(button.dataset.confirm));
});
const resend = document.querySelector("[data-resend]");
let resendTimer;
resend?.addEventListener("click", () => {
  resend.disabled = true;
  confirmation.textContent = "Se trimite un link nou…";
  confirmation.className = "notice";
  clearTimeout(resendTimer);
  resendTimer = setTimeout(() => {
    confirmation.textContent = "Am retrimis linkul. Folosește mesajul cel mai recent.";
    confirmation.className = "notice success confirm-status";
    setTimeout(() => { resend.disabled = false; }, 2500);
  }, 450);
});

const filters = document.querySelector("[data-filters]");
if (filters) {
  const search = document.querySelector("[data-search]");
  const query = search.elements.q;
  const sort = document.querySelector("#sort");
  const results = document.querySelector("[data-results]");
  const cards = [...results.querySelectorAll("[data-card]")];
  const count = document.querySelector("[data-result-count]");
  const empty = document.querySelector("[data-empty]");
  const loading = document.querySelector("[data-loading]");
  const catalogError = document.querySelector("[data-catalog-error]");
  const filterNames = ["year", "subject", "kind", "offer", "condition"];
  const wishlistOnly = params.get("vedere") === "wishlist";
  const normalize = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
  let loadingTimer;

  function relevance(card, term) {
    if (!term) return 0;
    const title = normalize(card.querySelector("h3").textContent);
    return title.startsWith(term) ? 2 : title.includes(term) ? 1 : 0;
  }

  function renderCatalog() {
    clearTimeout(loadingTimer);
    loading.hidden = true;
    catalogError.hidden = true;
    const term = normalize(query.value);
    const max = filters.elements.price.value;
    const shown = cards.filter(card =>
      (!wishlistOnly || saved.has(card.dataset.key)) &&
      normalize(card.textContent).includes(term) &&
      filterNames.every(name => !filters.elements[name].value ||
        filters.elements[name].value === card.dataset[name]) &&
      (max === "" || (card.dataset.price !== "" && Number(card.dataset.price) <= Number(max)))
    );
    shown.sort((a, b) => {
      if (sort.value === "newest") return b.dataset.date.localeCompare(a.dataset.date);
      if (sort.value === "relevance") return relevance(b, term) - relevance(a, term);
      if (a.dataset.price === "" || b.dataset.price === "") {
        return Number(a.dataset.price === "") - Number(b.dataset.price === "");
      }
      const difference = Number(a.dataset.price) - Number(b.dataset.price);
      return sort.value === "low" ? difference : -difference;
    });
    const matches = new Set(shown);
    for (const card of cards) card.hidden = !matches.has(card);
    results.append(...shown);
    results.hidden = shown.length === 0;
    empty.hidden = shown.length !== 0;
    count.textContent = shown.length === 1 ? "1 rezultat demonstrativ" : `${shown.length} rezultate demonstrative`;
  }

  query.value = params.get("q") || "";
  filters.elements.year.value = params.get("an") || "";
  filters.elements.subject.value = params.get("disciplina") || "";
  if (wishlistOnly) {
    document.querySelector("[data-market-title]").textContent = "Lista de dorințe";
    empty.querySelector("h2").textContent = "Nu ai materiale salvate care să corespundă";
    empty.querySelector("p").textContent = "Salvează materiale din catalog sau elimină filtrele.";
  }
  if (matchMedia("(min-width: 48.01rem)").matches) filters.closest("details").open = true;
  search.addEventListener("submit", event => {
    event.preventDefault();
    renderCatalog();
  });
  filters.addEventListener("input", renderCatalog);
  filters.addEventListener("reset", () => setTimeout(renderCatalog, 0));
  sort.addEventListener("change", renderCatalog);
  document.querySelector("[data-reset]").addEventListener("click", () => {
    search.reset();
    filters.reset();
    sort.value = "relevance";
    renderCatalog();
    query.focus();
  });
  document.querySelector("[data-simulate-loading]").addEventListener("click", () => {
    clearTimeout(loadingTimer);
    loading.hidden = false;
    catalogError.hidden = true;
    results.hidden = true;
    empty.hidden = true;
    count.textContent = "Se actualizează rezultatele…";
    loading.scrollIntoView({ block: "nearest" });
    loadingTimer = setTimeout(renderCatalog, 1200);
  });
  document.querySelector("[data-simulate-error]").addEventListener("click", () => {
    clearTimeout(loadingTimer);
    loading.hidden = true;
    results.hidden = true;
    empty.hidden = true;
    catalogError.hidden = false;
    count.textContent = "Catalog indisponibil";
    catalogError.querySelector("button").focus();
  });
  catalogError.querySelector("button").addEventListener("click", () => {
    renderCatalog();
    query.focus();
  });
  if (wishlistOnly) {
    const nav = document.querySelector(".student-nav");
    nav.querySelector("[aria-current]")?.removeAttribute("aria-current");
    nav.querySelector('a[href*="vedere=wishlist"]').setAttribute("aria-current", "page");
  }
  renderCatalog();
}

const detailViews = [...document.querySelectorAll("[data-detail]")];
if (detailViews.length) {
  const selected = detailViews.find(view => view.dataset.detail === params.get("material")) || detailViews[0];
  detailViews.forEach(view => { view.hidden = view !== selected; });
  selected.querySelectorAll("[data-photo]").forEach(button => button.addEventListener("click", () => {
    const photo = selected.querySelector("[data-gallery-image]");
    photo.src = button.dataset.photo;
    photo.alt = button.dataset.photoAlt;
    selected.querySelectorAll("[data-photo]").forEach(control => {
      control.setAttribute("aria-pressed", String(control === button));
    });
  }));
}

const profileMenu = document.querySelector(".profile-menu");
if (profileMenu) {
  profileMenu.addEventListener("keydown", event => {
    if (event.key === "Escape" && profileMenu.open) {
      profileMenu.open = false;
      profileMenu.querySelector("summary").focus();
    }
  });
  profileMenu.querySelectorAll("nav a").forEach(link => link.addEventListener("click", () => {
    profileMenu.open = false;
  }));
  document.addEventListener("click", event => {
    if (!profileMenu.contains(event.target)) profileMenu.open = false;
  });
}
