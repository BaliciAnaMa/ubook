import { loadConfig } from "./config.js";
import { createPrisma } from "./database.js";
import { domainAllowed, normalizeEmail } from "./security.js";

async function promote() {
  const config = loadConfig();
  const [input, rawReason, ...extra] = process.argv.slice(2);
  const actor = process.env.UBOOK_ADMIN_ACTOR?.trim();
  const reason = rawReason?.trim();
  if (!input || !reason || reason.length > 255 || !actor || actor.length > 50 || extra.length) {
    throw new Error("Parametrii promovării nu sunt valizi.");
  }
  const email = normalizeEmail(input);
  if (!domainAllowed(email, config.domains)) throw new Error("Domeniul adresei nu este aprobat.");
  const db = createPrisma(config.databaseUrl);
  try {
    await db.$transaction(async tx => {
      const account = await tx.account.findUnique({ where: { email } });
      if (!account?.verifiedAt || account.suspendedAt) throw new Error("Contul trebuie confirmat și activ.");
      const changed = await tx.account.updateMany({
        where: { id: account.id, role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null },
        data: { role: "ADMINISTRATOR" },
      });
      if (changed.count !== 1) throw new Error("Contul nu poate fi promovat.");
      await tx.administrativeAction.create({ data: {
        accountId: account.id, action: "ACORDARE_ROL_ADMINISTRATOR", actor, reason,
      } });
      await tx.session.deleteMany({ where: { accountId: account.id } });
    });
    console.info("Rolul Administrator a fost acordat, iar acțiunea a fost înregistrată.");
  } finally {
    await db.$disconnect();
  }
}

promote().catch(() => {
  console.error("Promovarea a eșuat. Verifică parametrii, configurarea MySQL și starea contului.");
  process.exitCode = 1;
});
