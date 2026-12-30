import type { Prisma } from "./generated/prisma/client.js";

export function lockActiveAdministrators(tx: Prisma.TransactionClient) {
  // CLI-ul și panoul serializează modificările care pot retrage accesul administrativ.
  return tx.$queryRaw<{ id: string; email: string }[]>`
    SELECT id, email FROM Account
    WHERE role = 'ADMINISTRATOR' AND verifiedAt IS NOT NULL AND suspendedAt IS NULL
    ORDER BY id FOR UPDATE
  `;
}
