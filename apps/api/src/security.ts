import { BadRequestException } from "@nestjs/common";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const emailPattern = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
export class InvalidInput extends BadRequestException {}

export const csrfDuration = 60 * 60_000;
const noncePattern = /^[A-Za-z0-9_-]{43}$/;

export const isNonce = (value: string) => noncePattern.test(value);
export const createToken = () => randomBytes(32).toString("base64url");
export const hashAttempt = (value: string, secret: string) =>
  createHmac("sha256", secret).update("attempt:").update(value).digest("hex");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function normalizeEmail(email: string): string {
  const value = email.trim().toLowerCase();
  const localPart = value.split("@")[0];
  if (value.length > 254 || localPart.length > 64 || localPart.startsWith(".") ||
      localPart.endsWith(".") || localPart.includes("..") || !emailPattern.test(value)) {
    throw new Error("Introdu o adresă de e-mail validă.");
  }
  return value;
}

export function domainAllowed(normalizedEmail: string, domains: ReadonlySet<string>): boolean {
  return domains.has(normalizedEmail.split("@")[1]);
}

export function isPasswordAllowed(password: string): boolean {
  return password.isWellFormed() && Buffer.byteLength(password, "utf8") <= 72 && [...password].length >= 15;
}

function signature(value: string, secret: string): string {
  return createHmac("sha256", secret).update("csrf:").update(value).digest("base64url");
}

function safeEqual(first: string, second: string): boolean {
  const firstBytes = Buffer.from(first);
  const secondBytes = Buffer.from(second);
  return firstBytes.length === secondBytes.length && timingSafeEqual(firstBytes, secondBytes);
}

export function createCsrf(secret: string, now = Date.now()) {
  const token = createToken();
  const value = `${token}.${now + csrfDuration}`;
  return { token, cookie: `${value}.${signature(value, secret)}` };
}

export function verifyCsrf(cookie: string | undefined, header: string | undefined, secret: string, now = Date.now()): boolean {
  if (!cookie || !header || !isNonce(header)) return false;
  const [token, expiresAt, proof, extra] = cookie.split(".");
  return extra === undefined && proof !== undefined && /^\d{13}$/.test(expiresAt) &&
    Number(expiresAt) > now && isNonce(proof) &&
    safeEqual(token, header) && safeEqual(proof, signature(`${token}.${expiresAt}`, secret));
}
