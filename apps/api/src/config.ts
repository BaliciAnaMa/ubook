import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import type { MailConfig } from "./mail.js";
import { domainAllowed, normalizeEmail } from "./security.js";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Lipsește configurarea ${name}.`);
  return value;
}

function integer(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Valoare numerică nevalidă pentru ${name}.`);
  }
  return value;
}

export function loadConfig() {
  const databaseUrl = required("DATABASE_URL");
  const parsedDatabase = new URL(databaseUrl);
  const appOrigin = new URL(required("APP_ORIGIN"));
  if (parsedDatabase.protocol !== "mysql:" || !parsedDatabase.hostname || parsedDatabase.pathname.length < 2) {
    throw new Error("DATABASE_URL trebuie să identifice o bază MySQL.");
  }
  if (!["http:", "https:"].includes(appOrigin.protocol) || appOrigin.username || appOrigin.password ||
      appOrigin.pathname !== "/" || appOrigin.search || appOrigin.hash) {
    throw new Error("APP_ORIGIN trebuie să fie o origine HTTP sau HTTPS.");
  }
  const production = process.env.NODE_ENV === "production";
  if (production && appOrigin.protocol !== "https:") {
    throw new Error("În producție APP_ORIGIN trebuie să folosească HTTPS.");
  }
  const domains = new Set(required("INSTITUTIONAL_DOMAINS").split(",").map(value => value.trim().toLowerCase()));
  if ([...domains].some(domain => !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(domain))) {
    throw new Error("INSTITUTIONAL_DOMAINS trebuie să conțină o listă de domenii DNS exacte.");
  }
  const sessionSecret = required("SESSION_SECRET");
  if (Buffer.byteLength(sessionSecret) < 32) throw new Error("SESSION_SECRET trebuie să aibă cel puțin 32 de octeți.");

  const registrationMode = process.env.REGISTRATION_MODE ?? "pilot";
  if (registrationMode !== "pilot" && registrationMode !== "institutional") {
    throw new Error("REGISTRATION_MODE trebuie să fie pilot sau institutional.");
  }
  const requestedEmailLimit = integer("REGISTRATION_EMAIL_LIMIT", 240, 1, 240);
  const otherBrevoSends = integer("BREVO_RESERVED_SENDS", 60, 0, 299);

  let pilotEmails: Set<string> | undefined;
  let mail: MailConfig | undefined;
  if (production) {
    if (domains.size !== 1 || !domains.has("ulbsibiu.ro")) {
      throw new Error("În producție domeniul instituțional acceptat este exclusiv ulbsibiu.ro.");
    }
    try {
      const entries = process.env.REGISTRATION_PILOT_EMAILS?.trim() || "";
      pilotEmails = new Set(entries ? entries.split(",").map(value => normalizeEmail(value)) : []);
      if ([...pilotEmails].some(email => !domainAllowed(email, domains))) throw new Error();
      if (registrationMode === "institutional") pilotEmails = undefined;
    } catch {
      throw new Error("REGISTRATION_PILOT_EMAILS trebuie să conțină adrese instituționale separate prin virgulă.");
    }
    const transport = required("MAIL_TRANSPORT");
    if (registrationMode === "institutional" && transport !== "brevo") {
      throw new Error("Înscrierea instituțională în producție necesită Brevo.");
    }
    if (transport === "brevo") {
      mail = { type: "brevo", apiKey: required("BREVO_API_KEY"), from: normalizeEmail(required("MAIL_FROM")) };
    } else if (transport !== "disabled") {
      throw new Error("În producție MAIL_TRANSPORT trebuie să fie brevo sau disabled.");
    }
  } else {
    mail = {
      type: "mailpit",
      host: required("MAIL_HOST"),
      port: integer("MAIL_PORT", 1025, 1, 65535),
      from: required("MAIL_FROM"),
    };
  }

  return {
    databaseUrl: parsedDatabase,
    appOrigin: appOrigin.origin,
    domains,
    sessionSecret,
    secureCookies: appOrigin.protocol === "https:",
    bindHost: process.env.BIND_HOST?.trim() || "127.0.0.1",
    port: integer("PORT", 3000, 1, 65535),
    trustProxy: process.env.TRUST_PROXY === "1",
    ipLimit: integer("AUTH_IP_LIMIT", 40, 5, 1000),
    registrationIpLimit: integer("REGISTRATION_IP_LIMIT", 20, 1, 1000),
    registrationEmailLimit: production ? Math.min(requestedEmailLimit, 300 - otherBrevoSends) : requestedEmailLimit,
    registrationAddressLimit: integer("REGISTRATION_ADDRESS_LIMIT", 3, 1, 100),
    mail,
    pilotEmails,
  };
}

export const CONFIG = Symbol("configurare-api");
export type AppConfig = ReturnType<typeof loadConfig>;
