import { fileURLToPath } from "node:url";
import { config } from "dotenv";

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

  const mailHost = process.env.MAIL_HOST?.trim();
  if (!production && !mailHost) throw new Error("Pentru rularea locală configurează serverul SMTP de test.");
  const mail = mailHost ? {
    host: mailHost,
    port: integer("MAIL_PORT", 1025, 1, 65535),
    from: required("MAIL_FROM"),
  } : undefined;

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
    registrationAddressLimit: integer("REGISTRATION_ADDRESS_LIMIT", 3, 1, 100),
    mail,
  };
}

export const CONFIG = Symbol("configurare-api");
export type AppConfig = ReturnType<typeof loadConfig>;
