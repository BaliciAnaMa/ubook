import { ForbiddenException, Inject, Injectable, HttpException, UnauthorizedException } from "@nestjs/common";
import bcrypt from "bcrypt";
import { createMailTransport } from "./mail.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { InvalidInput, createToken, domainAllowed, hashAttempt, hashToken, isNonce, isPasswordAllowed, normalizeEmail } from "./security.js";

const minute = 60_000;
const hour = 60 * minute;
const mailQuotaGuard = "ubook-verification-mail-quota";
export const sessionDuration = 8 * hour;
export const setupDuration = 15 * minute;
const invalidLogin = "Adresa sau parola este incorectă ori contul nu este activ.";
const invalidToken = "Linkul de confirmare a expirat sau nu mai este valabil.";
const invalidSetup = "Termenul pentru alegerea parolei a expirat. Solicită un link nou.";
const placeholderHash = bcrypt.hashSync(createToken(), 10);

function emailFrom(input: string): string {
  try {
    return normalizeEmail(input);
  } catch {
    throw new InvalidInput("Introdu o adresă de e-mail validă.");
  }
}

async function consumeAttempt(tx: Prisma.TransactionClient, key: string, duration: number, limit: number, now: Date) {
  await tx.$executeRaw`INSERT INTO AuthAttempt (\`key\`, windowStart, count)
    VALUES (${key}, ${now}, 0) ON DUPLICATE KEY UPDATE count = count`;
  const attempt = await tx.authAttempt.findUniqueOrThrow({ where: { key } });
  if (now.getTime() >= attempt.windowStart.getTime() + duration) {
    await tx.authAttempt.update({ where: { key }, data: { windowStart: now, count: 1 } });
    return true;
  }
  if (attempt.count >= limit) return false;
  await tx.authAttempt.update({ where: { key }, data: { count: { increment: 1 } } });
  return true;
}

@Injectable()
export class Auth {
  private readonly mail;

  constructor(@Inject(Database) private readonly database: Database, @Inject(CONFIG) private readonly config: AppConfig) {
    this.mail = createMailTransport(config.mail);
  }

  private async sendVerification(email: string, token: string) {
    try {
      await this.mail?.({
        to: email,
        subject: "Confirmă adresa instituțională pentru UBook",
        text: `Dacă ai cerut înscrierea la UBook, confirmă adresa în următoarea oră și alege parola contului tău. Dacă nu ai inițiat înscrierea, ignoră acest mesaj.\n${this.config.appOrigin}/confirma-adresa#token=${token}`,
      });
    } catch {
      console.error("Trimiterea mesajului de confirmare UBook a eșuat.");
    }
  }

  private async lockMailQuota(tx: Prisma.TransactionClient) {
    const lockTime = new Date();
    // Ia același lock înaintea citirilor tranzacției, inclusiv când API rulează în mai multe procese.
    await tx.$executeRaw`INSERT INTO AuthAttempt (\`key\`, windowStart, count)
      VALUES (${mailQuotaGuard}, ${lockTime}, 0) ON DUPLICATE KEY UPDATE windowStart = ${lockTime}`;
    const now = new Date();
    const recentSends = await tx.verificationMailReservation.count({
      where: { createdAt: { gt: new Date(now.getTime() - 24 * hour) } },
    });
    if (recentSends >= this.config.registrationEmailLimit) {
      throw new HttpException("Limita de e-mailuri de confirmare a fost atinsă. Reîncearcă mai târziu.", 429);
    }
    return now;
  }

  private canSendVerification(email: string) {
    return this.mail !== undefined && (this.config.pilotEmails?.has(email) ?? true);
  }

  async register(input: string, ip: string) {
    const email = emailFrom(input);
    if (!domainAllowed(email, this.config.domains)) {
      throw new InvalidInput("Folosește o adresă instituțională dintr-un domeniu acceptat.");
    }
    if (!this.canSendVerification(email)) return;
    const token = createToken();
    const send = await this.database.client.$transaction(async tx => {
      const now = await this.lockMailQuota(tx);
      if (!await consumeAttempt(tx, hashAttempt(`register:ip:${ip}`, this.config.sessionSecret), hour, this.config.registrationIpLimit, now) ||
          !await consumeAttempt(tx, hashAttempt(`register:email:${email}`, this.config.sessionSecret), hour, this.config.registrationAddressLimit, now)) return false;

      const account = await tx.account.findUnique({ where: { email } });
      if (account && (account.verifiedAt || account.suspendedAt || account.role !== "STUDENT")) return false;

      const registration = await tx.pendingRegistration.findUnique({ where: { email } });
      const replacement = { verificationHash: hashToken(token), setupHash: null, expiresAt: new Date(now.getTime() + hour) };
      if (registration) {
        const updated = await tx.pendingRegistration.updateMany({
          where: { email, expiresAt: { lte: now } },
          data: replacement,
        });
        if (updated.count !== 1) return false;
      } else {
        await tx.pendingRegistration.create({ data: { email, ...replacement } });
      }
      await tx.verificationMailReservation.create({ data: { createdAt: now } });
      return true;
    });
    if (send) void this.sendVerification(email, token);
  }

  async confirm(token: string) {
    if (!isNonce(token)) throw new InvalidInput(invalidToken);
    const verificationHash = hashToken(token);
    const setupToken = createToken();
    const now = new Date();
    const registrations = this.database.client.pendingRegistration;
    const pending = await registrations.findUnique({ where: { verificationHash } });
    if (!pending || !domainAllowed(pending.email, this.config.domains) || !this.canSendVerification(pending.email)) {
      throw new InvalidInput(invalidToken);
    }
    const updated = await registrations.updateMany({
      where: { email: pending.email, verificationHash, expiresAt: { gt: now } },
      data: { verificationHash: null, setupHash: hashToken(setupToken), expiresAt: new Date(now.getTime() + setupDuration) },
    });
    if (updated.count !== 1) throw new InvalidInput(invalidToken);
    return setupToken;
  }

  async setPassword(token: string | undefined, password: string) {
    if (!token || !isNonce(token)) throw new InvalidInput(invalidSetup);
    const setupHash = hashToken(token);
    const pending = await this.database.client.pendingRegistration.findUnique({ where: { setupHash } });
    if (!pending || pending.expiresAt.getTime() <= Date.now() || !domainAllowed(pending.email, this.config.domains) ||
        !this.canSendVerification(pending.email)) {
      throw new InvalidInput(invalidSetup);
    }
    if (!isPasswordAllowed(password)) {
      throw new InvalidInput("Parola trebuie să aibă minimum 15 caractere și maximum 72 de octeți în UTF-8.");
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date();
    await this.database.client.$transaction(async tx => {
      const consumed = await tx.pendingRegistration.deleteMany({
        where: { email: pending.email, setupHash, expiresAt: { gt: now } },
      });
      if (consumed.count !== 1) throw new InvalidInput(invalidSetup);

      const account = await tx.account.findUnique({ where: { email: pending.email } });
      if (!account) {
        await tx.account.create({ data: { email: pending.email, passwordHash, verifiedAt: now } });
        return;
      }

      // Conturile vechi neverificate primesc parola aleasă după dovada accesului la adresă.
      const updated = await tx.account.updateMany({
        where: { id: account.id, verifiedAt: null, suspendedAt: null, role: "STUDENT" },
        data: { passwordHash, verifiedAt: now },
      });
      if (updated.count !== 1) throw new InvalidInput(invalidSetup);
      await tx.verificationToken.deleteMany({ where: { accountId: account.id } });
      await tx.session.deleteMany({ where: { accountId: account.id } });
    });
  }

  async resend(input: string) {
    const email = emailFrom(input);
    if (!domainAllowed(email, this.config.domains) || !this.canSendVerification(email)) return;
    const token = createToken();
    const send = await this.database.client.$transaction(async tx => {
      const now = await this.lockMailQuota(tx);
      const eligible = { email, OR: [{ setupHash: null }, { expiresAt: { lte: now } }] };
      if (!await tx.pendingRegistration.findFirst({ where: eligible, select: { email: true } })) return false;
      const allowed = await consumeAttempt(tx, hashAttempt(`resend:${email}`, this.config.sessionSecret), hour, 3, now);
      if (!allowed) return false;
      const updated = await tx.pendingRegistration.updateMany({
        where: eligible,
        data: { verificationHash: hashToken(token), setupHash: null, expiresAt: new Date(now.getTime() + hour) },
      });
      if (updated.count !== 1) return false;
      await tx.verificationMailReservation.create({ data: { createdAt: now } });
      return true;
    });
    if (send) void this.sendVerification(email, token);
  }

  async login(input: string, password: string, ip: string, oldSession: string | undefined) {
    const email = emailFrom(input);
    const now = new Date();
    const pair = hashAttempt(`login:pair:${email}/${ip}`, this.config.sessionSecret);
    const rateLimitError = () => new HttpException("Prea multe încercări. Încearcă din nou peste 15 minute.", 429);
    // Contorul global se eliberează înainte ca bcrypt să ocupe tranzacția perechii cont–IP.
    const ipAllowed = await this.database.client.$transaction(tx =>
      consumeAttempt(tx, hashAttempt(`login:ip:${ip}`, this.config.sessionSecret), 15 * minute, this.config.ipLimit, now),
    );
    if (!ipAllowed) throw rateLimitError();

    const result = await this.database.client.$transaction(async tx => {
      if (!await consumeAttempt(tx, pair, 15 * minute, 5, now)) return { limited: true } as const;

      const account = await tx.account.findUnique({ where: { email } });
      const validPassword = isPasswordAllowed(password);
      const matches = await bcrypt.compare(validPassword ? password : "", account?.passwordHash ?? placeholderHash);
      if (!validPassword || !matches || !account?.verifiedAt || account.suspendedAt ||
          (account.role !== "ADMINISTRATOR" && !domainAllowed(email, this.config.domains))) return null;

      // Suspendarea și revocarea sesiunilor folosesc același lock pe cont.
      const [current] = await tx.$queryRaw<{ role: "ADMINISTRATOR" | "STUDENT"; passwordHash: string }[]>`
        SELECT role, passwordHash FROM Account
        WHERE id = ${account.id} AND verifiedAt IS NOT NULL AND suspendedAt IS NULL FOR UPDATE
      `;
      if (!current || current.passwordHash !== account.passwordHash ||
          (current.role !== "ADMINISTRATOR" && !domainAllowed(email, this.config.domains))) return null;

      const token = createToken();
      if (oldSession && isNonce(oldSession)) {
        await tx.session.deleteMany({ where: { tokenHash: hashToken(oldSession) } });
      }
      await tx.session.create({ data: {
        tokenHash: hashToken(token),
        accountId: account.id,
        expiresAt: new Date(now.getTime() + sessionDuration),
        lastActivityAt: now,
      } });
      await tx.authAttempt.delete({ where: { key: pair } });
      return { user: { email: account.email, role: current.role }, token };
    }, { timeout: 15_000 });
    if (!result) throw new UnauthorizedException(invalidLogin);
    if ("limited" in result) throw rateLimitError();
    return result;
  }

  async session(token: string | undefined, { trackActivity = true } = {}) {
    if (!token || !isNonce(token)) throw new UnauthorizedException("Autentifică-te pentru a continua.");
    const now = new Date();
    const where = {
      tokenHash: hashToken(token),
      expiresAt: { gt: now },
      lastActivityAt: { gt: new Date(now.getTime() - 30 * minute) },
      account: { verifiedAt: { not: null }, suspendedAt: null },
    };
    const db = this.database.client;
    const session = await db.session.findFirst({ where, select: { account: { select: { email: true, role: true } } } });
    if (!session) throw new UnauthorizedException("Sesiunea nu mai este activă.");
    if (session.account.role !== "ADMINISTRATOR" && !domainAllowed(session.account.email, this.config.domains)) {
      throw new UnauthorizedException("Sesiunea nu mai este activă.");
    }
    // Citirile automate nu trebuie să țină deschisă o sesiune inactivă.
    if (trackActivity && (await db.session.updateMany({ where, data: { lastActivityAt: now } })).count !== 1) {
      throw new UnauthorizedException("Sesiunea nu mai este activă.");
    }
    return session.account;
  }

  async logout(token: string | undefined) {
    if (token && isNonce(token)) await this.database.client.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async verifyAdministrator(token: string | undefined) {
    const user = await this.session(token);
    if (user.role !== "ADMINISTRATOR") throw new ForbiddenException("Această acțiune este rezervată administratorilor.");
    return user;
  }
}
