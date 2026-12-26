import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";
import { createMailTransport } from "../src/mail.js";
import { Auth } from "../src/auth.js";
import type { Database } from "../src/database.js";
import { createToken } from "../src/security.js";

function production() {
  Object.assign(process.env, {
    NODE_ENV: "production",
    APP_ORIGIN: "https://ubook.exemplu.test",
    DATABASE_URL: "mysql://local@localhost/ubook",
    INSTITUTIONAL_DOMAINS: "ulbsibiu.ro",
    SESSION_SECRET: "valoare exclusiv sintetică pentru teste locale",
    MAIL_TRANSPORT: "disabled",
    MAIL_FROM: "ubook@exemplu.test",
    REGISTRATION_PILOT_EMAILS: "",
  });
}

test("în producție sunt admise exclusiv domeniul aprobat și adresele pilot normalizate", () => {
  const values = { ...process.env };
  try {
    production();
    assert.equal(loadConfig().pilotEmails?.size, 0);
    process.env.REGISTRATION_PILOT_EMAILS = " EXEMPLU@ULBSIBIU.RO ";
    assert.deepEqual([...loadConfig().pilotEmails!], ["exemplu@ulbsibiu.ro"]);
    process.env.REGISTRATION_PILOT_EMAILS = "exemplu@exemplu.test";
    assert.throws(loadConfig, /REGISTRATION_PILOT_EMAILS/);
    process.env.INSTITUTIONAL_DOMAINS = "ulbsibiu.ro,exemplu.test";
    assert.throws(loadConfig, /ulbsibiu\.ro/);
  } finally {
    process.env = values;
  }
});

test("producția cere transport explicit și datele Brevo doar la activare", () => {
  const values = { ...process.env };
  try {
    production();
    assert.equal(createMailTransport(loadConfig().mail), undefined);
    delete process.env.MAIL_TRANSPORT;
    assert.throws(loadConfig, /MAIL_TRANSPORT/);
    process.env.MAIL_TRANSPORT = "brevo";
    delete process.env.BREVO_API_KEY;
    assert.throws(loadConfig, /BREVO_API_KEY/);
  } finally {
    process.env = values;
  }
});

test("Brevo primește datele tranzacționale prin HTTPS și nu urmărește redirecționări", async () => {
  const calls: Array<{ url: string; options?: RequestInit }> = [];
  const request: typeof fetch = async (url, options) => {
    calls.push({ url: String(url), options });
    return new Response(null, { status: 201 });
  };
  const send = createMailTransport({ type: "brevo", from: "ubook@exemplu.test", apiKey: "test-local" }, request)!;
  await send({ to: "student@exemplu.test", subject: "Confirmă adresa", text: "https://ubook.exemplu.test/confirma-adresa#token=exemplu" });
  assert.equal(calls.length, 1);
  const [{ url, options }] = calls;
  assert.equal(url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(options?.method, "POST");
  assert.equal(options?.redirect, "error");
  assert.ok(options?.signal);
  assert.equal(new Headers(options?.headers).get("api-key"), "test-local");
  const payload = JSON.parse(String(options?.body));
  assert.equal(payload.textContent, "https://ubook.exemplu.test/confirma-adresa#token=exemplu");
  assert.equal(payload.to[0].contactPixelTrackingConsent, false);
  assert.equal(payload.sender.email, "ubook@exemplu.test");
});

test("răspunsurile Brevo eșuate și erorile de rețea nu expun detaliile furnizorului", async () => {
  const conf = { type: "brevo", from: "ubook@exemplu.test", apiKey: "test-local" } as const;
  const message = { to: "student@exemplu.test", subject: "Confirmă adresa", text: "mesaj" };
  const scenarios: Array<typeof fetch> = [
    async () => new Response("valoare privată", { status: 429 }),
    async () => { throw new Error("valoare privată"); },
  ];
  for (const request of scenarios) {
    await assert.rejects(createMailTransport(conf, request)!(message), { message: "Furnizorul de e-mail nu a acceptat mesajul." });
  }
});

test("pilotul închis respinge și confirmarea sau alegerea parolei pentru linkurile deja emise", async () => {
  const values = { ...process.env };
  try {
    production();
    process.env.MAIL_TRANSPORT = "brevo";
    process.env.BREVO_API_KEY = "test-local";
    const pending = { email: "exemplu@ulbsibiu.ro", expiresAt: new Date(Date.now() + 60_000) };
    process.env.REGISTRATION_PILOT_EMAILS = pending.email;
    const config = loadConfig();
    const database = {
      client: {
        pendingRegistration: {
          findUnique: async () => pending,
          updateMany: async () => ({ count: 1 }),
        },
        $transaction: async () => { throw new Error("Pilotul închis nu trebuie să modifice baza."); },
      },
    } as unknown as Database;
    const auth = new Auth(database, config);
    assert.ok(await auth.confirm(createToken()));
    config.pilotEmails!.delete(pending.email);
    await auth.register(pending.email, "127.0.0.1");
    await auth.resend(pending.email);
    await assert.rejects(auth.confirm(createToken()), /Linkul de confirmare/);
    await assert.rejects(auth.setPassword(createToken(), "Parolă sintetică validă"), /Termenul pentru alegerea parolei/);
  } finally {
    process.env = values;
  }
});

test("înscrierea instituțională este explicită și păstrează rezervă pentru celelalte trimiteri", () => {
  const values = { ...process.env };
  try {
    production();
    delete process.env.REGISTRATION_MODE;
    delete process.env.REGISTRATION_EMAIL_LIMIT;
    delete process.env.BREVO_RESERVED_SENDS;
    process.env.REGISTRATION_PILOT_EMAILS = "exemplu@ulbsibiu.ro";
    assert.equal(loadConfig().pilotEmails?.size, 1);
    assert.equal(loadConfig().registrationEmailLimit, 240);
    process.env.REGISTRATION_MODE = "institutional";
    assert.throws(loadConfig, /Brevo/);
    process.env.MAIL_TRANSPORT = "brevo";
    process.env.BREVO_API_KEY = "test-local";
    assert.equal(loadConfig().pilotEmails, undefined);
    process.env.BREVO_RESERVED_SENDS = "110";
    assert.equal(loadConfig().registrationEmailLimit, 190);
    process.env.REGISTRATION_EMAIL_LIMIT = "120";
    assert.equal(loadConfig().registrationEmailLimit, 120);
    process.env.REGISTRATION_EMAIL_LIMIT = "241";
    assert.throws(loadConfig, /REGISTRATION_EMAIL_LIMIT/);
    process.env.REGISTRATION_EMAIL_LIMIT = "240";
    process.env.REGISTRATION_MODE = "pilot";
    assert.equal(loadConfig().pilotEmails?.size, 1);
    process.env.REGISTRATION_MODE = "necunoscut";
    assert.throws(loadConfig, /REGISTRATION_MODE/);
  } finally {
    process.env = values;
  }
});
