import { Body, ConflictException, Controller, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, Patch, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { lockActiveAdministrators } from "./account-locks.js";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma, Role } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { InvalidInput } from "./security.js";

const pageSize = 15;
const control = /[\u0000-\u001f\u007f]/u;
const selected = { id: true, email: true, role: true, verifiedAt: true, suspendedAt: true } as const;

export function parseAdminUserFilters(query: Record<string, unknown>): {
  q: string; role?: Role; status?: "active" | "suspended" | "pending"; page: number;
} {
  const { q = "", role, status, page = "1" } = query;
  if (typeof q !== "string" || !q.isWellFormed() || q.length > 254 || control.test(q) ||
      (role !== undefined && role !== "STUDENT" && role !== "ADMINISTRATOR") ||
      (status !== undefined && status !== "active" && status !== "suspended" && status !== "pending") ||
      typeof page !== "string" || !/^[1-9][0-9]{0,4}$/.test(page)) {
    throw new InvalidInput("Verifică filtrele și pagina din lista de utilizatori.");
  }
  return { q: q.trim().toLowerCase(), role, status, page: Number(page) };
}

export function parseAdminUserChange(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      Object.keys(input).length !== 2 || !("action" in input) || !("reason" in input)) {
    throw new InvalidInput("Alege o acțiune și completează motivul.");
  }
  const { action, reason } = input;
  if ((action !== "SUSPEND" && action !== "REACTIVATE") || typeof reason !== "string" ||
      !reason.isWellFormed() || control.test(reason) || !reason.trim() || reason.trim().length > 255) {
    throw new InvalidInput("Alege o acțiune validă și scrie motivul în cel mult 255 de caractere.");
  }
  return { action, reason: reason.trim() };
}

function userRow(row: Prisma.AccountGetPayload<{ select: typeof selected }>, actorEmail: string) {
  return {
    id: row.id, email: row.email, role: row.role, self: row.email === actorEmail,
    status: row.suspendedAt ? "suspended" : row.verifiedAt ? "active" : "pending",
  };
}

@Injectable()
export class AdminUsers {
  constructor(@Inject(Database) private readonly database: Database) {}

  async list(email: string, query: Record<string, unknown>) {
    const { q, role, status, page } = parseAdminUserFilters(query);
    const where: Prisma.AccountWhereInput = {
      ...(q ? { email: { contains: q.replace(/[\\%_]/g, "\\$&") } } : {}),
      ...(role ? { role } : {}),
      ...(status === "active" ? { verifiedAt: { not: null }, suspendedAt: null } : {}),
      ...(status === "pending" ? { verifiedAt: null, suspendedAt: null } : {}),
      ...(status === "suspended" ? { suspendedAt: { not: null } } : {}),
    };
    const database = this.database.client;
    const [total, rows] = await database.$transaction([
      database.account.count({ where }),
      database.account.findMany({ where, select: selected, orderBy: [{ email: "asc" }, { id: "asc" }], skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: rows.map(row => userRow(row, email)), total, page, pageSize };
  }

  async change(email: string, accountId: string, input: unknown) {
    const { action, reason } = parseAdminUserChange(input);
    const suspend = action === "SUSPEND";
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(accountId)) {
      throw new InvalidInput("Identificatorul contului nu este valid.");
    }
    return this.database.client.$transaction(async tx => {
      const administrators = await lockActiveAdministrators(tx);
      const actor = administrators.find(admin => admin.email === email);
      if (!actor) throw new ForbiddenException("Administrarea conturilor cere un administrator activ.");
      const [target] = await tx.$queryRaw<{ id: string; suspendedAt: Date | null }[]>`
        SELECT id, suspendedAt FROM Account WHERE id = ${accountId.toLowerCase()} FOR UPDATE
      `;
      if (!target) throw new NotFoundException("Contul nu a fost găsit.");
      if (suspend && administrators.length === 1 && administrators[0].id === target.id) {
        throw new ConflictException("Ultimul administrator activ trebuie să își păstreze accesul.");
      }
      if (target.id === actor.id) throw new ConflictException("Nu îți poți modifica propriul acces.");
      if (suspend === (target.suspendedAt !== null)) {
        return userRow(await tx.account.findUniqueOrThrow({ where: { id: target.id }, select: selected }), email);
      }
      const updated = await tx.account.update({ where: { id: target.id }, data: { suspendedAt: suspend ? new Date() : null }, select: selected });
      await tx.session.deleteMany({ where: { accountId: target.id } });
      await tx.administrativeAction.create({ data: {
        accountId: target.id, actor: actor.id, action: suspend ? "SUSPENDARE_CONT" : "REACTIVARE_CONT", reason,
      } });
      return userRow(updated, email);
    }, { isolationLevel: "ReadCommitted" });
  }
}

@Controller("admin/users")
export class AdminUsersController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(AdminUsers) private readonly users: AdminUsers,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async list(@Req() request: Request, @Query() query: Record<string, unknown>) {
    const actor = await this.auth.verifyAdministrator(listingSessionCookie(request));
    return this.users.list(actor.email, query);
  }

  @Patch(":id")
  async change(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    const actor = await this.auth.verifyAdministrator(listingSessionCookie(request));
    return this.users.change(actor.email, id, body);
  }
}
