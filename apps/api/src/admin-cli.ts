import bcrypt from "bcrypt";
import { lockActiveAdministrators } from "./account-locks.js";
import { loadConfig } from "./config.js";
import { createPrisma } from "./database.js";
import { domainAllowed, isPasswordAllowed, normalizeEmail } from "./security.js";

const creation = "CREARE_ADMINISTRATOR";
const invalidParameters = "Parametrii operațiunii administrative nu sunt valizi.";

async function readInput(): Promise<Record<string, unknown>> {
  let input = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    input += chunk;
    if (Buffer.byteLength(input, "utf8") > 4096) throw new Error(invalidParameters);
  }
  const value: unknown = JSON.parse(input);
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(invalidParameters);
  return value as Record<string, unknown>;
}

function text(value: unknown, limit: number): string {
  if (typeof value !== "string" || !value.trim() || value.trim().length > limit) {
    throw new Error(invalidParameters);
  }
  return value.trim();
}

async function run() {
  const config = loadConfig();
  const actor = text(process.env.UBOOK_ADMIN_ACTOR, 50);
  const [first, argument, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error(invalidParameters);

  // Promovarea operatorului existent rămâne compatibilă cu instrumentele anterioare.
  const action = argument === undefined ? first : "promoveaza";
  if (action !== "creeaza" && action !== "recupereaza" && action !== "retrogradeaza" && action !== "promoveaza") {
    throw new Error(invalidParameters);
  }
  if (action === "promoveaza" && argument === undefined) throw new Error(invalidParameters);

  const input = action === "promoveaza" ? { email: first, reason: argument } : await readInput();
  const email = normalizeEmail(text(input.email, 254));
  const reason = text(input.reason, 255);
  const changesPassword = action === "creeaza" || action === "recupereaza";
  let passwordHash: string | undefined;
  if (changesPassword) {
    if (typeof input.password !== "string" || !isPasswordAllowed(input.password)) {
      throw new Error("Parola contului administrativ nu respectă politica UBook.");
    }
    passwordHash = await bcrypt.hash(input.password, 10);
  }
  if ((action === "promoveaza" || action === "retrogradeaza") && !domainAllowed(email, config.domains)) {
    throw new Error("Domeniul adresei nu este aprobat.");
  }
  const replacement = action === "retrogradeaza" ? normalizeEmail(text(input.replacement, 254)) : undefined;
  if (replacement && (input.confirmed !== true || replacement === email ||
      normalizeEmail(text(process.env.REGISTRATION_PILOT_EMAILS, 254)) !== email)) {
    throw new Error("Retrogradarea cere confirmarea explicită a operatorului vechi din pilot.");
  }

  const db = createPrisma(config.databaseUrl);
  try {
    await db.$transaction(async tx => {
      await lockActiveAdministrators(tx);
      if (action === "creeaza") {
        const created = await tx.account.create({ data: {
          email, passwordHash: passwordHash!, role: "ADMINISTRATOR", verifiedAt: new Date(),
        } });
        await tx.administrativeAction.create({ data: { accountId: created.id, action: creation, actor, reason } });
        return;
      }

      const account = await tx.account.findUnique({ where: { email }, select: { id: true } });
      if (!account) throw new Error("Contul administrativ nu este disponibil.");
      const requiredRole = action === "promoveaza" ? "STUDENT" : "ADMINISTRATOR";
      if (replacement) {
        const now = new Date();
        const confirmed = await tx.session.findFirst({ where: {
          expiresAt: { gt: now },
          lastActivityAt: { gt: new Date(now.getTime() - 30 * 60_000) },
          account: {
            email: replacement, role: "ADMINISTRATOR", verifiedAt: { not: null }, suspendedAt: null,
            audit: { some: { action: creation } },
          },
        }, select: { accountId: true } });
        if (!confirmed) throw new Error("Contul dedicat trebuie să aibă o sesiune activă înainte de retrogradare.");
      }

      const changed = await tx.account.updateMany({
        where: {
          id: account.id, role: requiredRole, verifiedAt: { not: null }, suspendedAt: null,
          ...(replacement ? { audit: { none: { action: creation } } } : {}),
        },
        data: {
          ...(action === "promoveaza" ? { role: "ADMINISTRATOR" } : {}),
          ...(action === "retrogradeaza" ? { role: "STUDENT" } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
      });
      if (changed.count !== 1) throw new Error("Contul nu îndeplinește condițiile operațiunii.");
      const auditAction = action === "promoveaza" ? "ACORDARE_ROL_ADMINISTRATOR"
        : action === "retrogradeaza" ? "REVOCARE_ROL_ADMINISTRATOR" : "RECUPERARE_ADMINISTRATOR";
      await tx.administrativeAction.create({ data: { accountId: account.id, action: auditAction, actor, reason } });
      await tx.session.deleteMany({ where: { accountId: account.id } });
    }, { isolationLevel: "ReadCommitted" });
    console.info("Operațiunea administrativă a fost înregistrată.");
  } finally {
    await db.$disconnect();
  }
}

run().catch(() => {
  // Erorile driverului și datele de intrare nu ajung în logurile operatorului.
  console.error("Operațiunea administrativă a eșuat. Verifică permisiunile, parametrii și starea contului.");
  process.exitCode = 1;
});
