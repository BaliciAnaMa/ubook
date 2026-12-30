import {
  Body, ConflictException, Controller, ForbiddenException, Get, Inject, Injectable,
  NotFoundException, Param, Patch, Post, Query, Req,
} from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import type { ReportTarget } from "./generated/prisma/enums.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { listingId } from "./listings-input.js";
import { partialHandover, reservationStatus } from "./reservation-rules.js";
import { InvalidInput } from "./security.js";

type Viewer = Awaited<ReturnType<Auth["session"]>>;

function reportFields(raw: unknown, allowed: readonly string[]) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new InvalidInput("Datele raportării nu sunt valide.");
  const fields = raw as Record<string, unknown>;
  if (Object.keys(fields).some(field => !allowed.includes(field))) throw new InvalidInput("Raportarea conține câmpuri nepermise.");
  return fields;
}

function reportText(raw: unknown, label: string, limit: number) {
  if (typeof raw !== "string" || !raw.isWellFormed() || !raw.trim() || raw.length > limit) {
    throw new InvalidInput(`${label} trebuie să conțină între 1 și ${limit} de caractere.`);
  }
  return raw.trim();
}

export function reportInput(raw: unknown): { listingId: string; target: ReportTarget; reason: string; messageId?: string } {
  const input = reportFields(raw, ["listingId", "target", "reason", "messageId", "shareEvidence"]);
  const { target } = input;
  if (target !== "LISTING" && target !== "OWNER" && target !== "CHAT_PEER") {
    throw new InvalidInput("Selectează ce dorești să raportezi.");
  }
  const common = { listingId: listingId(input.listingId), target, reason: reportText(input.reason, "Motivul", 1000) } as const;
  if (target === "CHAT_PEER") {
    if (input.shareEvidence !== true) {
      throw new InvalidInput("Confirmă că mesajul selectat poate fi văzut de administrator.");
    }
    return { ...common, messageId: listingId(input.messageId) };
  }
  if ("messageId" in input || "shareEvidence" in input) throw new InvalidInput("Dovada este disponibilă pentru raportarea din conversație.");
  return common;
}

export function resolutionInput(raw: unknown) {
  const input = reportFields(raw, ["status", "resolution", "releaseReservation"]);
  if (input.status !== "RESOLVED" && input.status !== "DISMISSED") {
    throw new InvalidInput("Selectează starea finală a raportării.");
  }
  if (input.releaseReservation !== undefined && (input.releaseReservation !== true || input.status !== "RESOLVED")) {
    throw new InvalidInput("Eliberarea materialului cere o soluție confirmată.");
  }
  return { status: input.status, resolution: reportText(input.resolution, "Motivul soluționării", 255),
    ...(input.releaseReservation ? { releaseReservation: true } : {}),
  } as const;
}

export function reportsQuery(raw: unknown) {
  const input = reportFields(raw, ["status", "page"]);
  const { status, page } = input;
  if (status !== undefined && status !== "OPEN" && status !== "RESOLVED" && status !== "DISMISSED") {
    throw new InvalidInput("Starea raportării nu este validă.");
  }
  if (page !== undefined && (typeof page !== "string" || !/^[1-9]\d{0,2}$/.test(page))) {
    throw new InvalidInput("Pagina raportărilor nu este validă.");
  }
  return { status, page: page === undefined ? 1 : Number(page) } as const;
}

const reportSelect = {
  id: true, target: true, reason: true, status: true, resolution: true, createdAt: true, closedAt: true,
  targetAccountId: true, evidenceText: true, listing: { select: { id: true, title: true, status: true } },
  reservation: { select: { id: true, expiresAt: true, status: true, ownerConfirmedAt: true, borrowerConfirmedAt: true } },
} as const satisfies Prisma.ReportSelect;
type ReportRow = Prisma.ReportGetPayload<{ select: typeof reportSelect }>;

function reportView({ evidenceText, reservation, ...rest }: ReportRow) {
  return { ...rest, evidence: evidenceText === null ? null : { text: evidenceText },
    canReleaseReservation: rest.status === "OPEN" && reservation !== null &&
      reservationStatus(reservation.status, reservation.expiresAt, new Date(), partialHandover(reservation)) === "IN_REVIEW",
  };
}

function requireRole(viewer: Viewer, role: Viewer["role"]) {
  if (viewer.role !== role) throw new ForbiddenException(
    role === "STUDENT" ? "Raportările pot fi trimise de studenți." : "Raportările sunt gestionate de administratori.",
  );
}

async function activeAccount(tx: Prisma.TransactionClient, viewer: Viewer) {
  const account = await tx.account.findFirst({
    where: { email: viewer.email, role: viewer.role, verifiedAt: { not: null }, suspendedAt: null }, select: { id: true },
  });
  if (!account) throw new ForbiddenException("Contul nu are acces la raportări.");
  return account.id;
}

const rejectTarget = () => new NotFoundException("Elementul raportat nu este disponibil.");

@Injectable()
export class Reports {
  constructor(@Inject(Database) private readonly database: Database) {}

  async create(viewer: Viewer, body: unknown) {
    requireRole(viewer, "STUDENT");
    const { listingId: id, target, reason, messageId } = reportInput(body);
    return this.database.client.$transaction(async tx => {
      const reporterId = await activeAccount(tx, viewer);
      // Blocarea contului serializează cererile concurente ale aceluiași student.
      await tx.$queryRaw`SELECT id FROM Account WHERE id = ${reporterId} FOR UPDATE`;
      await activeAccount(tx, viewer);

      const listing = await tx.listing.findFirst({
        where: { id, ...(target === "CHAT_PEER" ? {} : { status: "ACTIVE", entry: { active: true } }) },
        select: { ownerId: true },
      });
      if (!listing) throw rejectTarget();

      let targetAccountId: string | null = null;
      let evidenceText: string | null = null;
      if (target === "CHAT_PEER") {
        if (!messageId) throw rejectTarget();
        const message = await tx.chatMessage.findFirst({
          where: {
            id: messageId, recipientId: reporterId,
            conversation: { listingId: id, OR: [{ ownerId: reporterId }, { studentId: reporterId }] },
          },
          select: { senderId: true, text: true },
        });
        if (!message || message.senderId === reporterId) throw rejectTarget();
        targetAccountId = message.senderId;
        evidenceText = message.text;
      } else {
        if (listing.ownerId === reporterId) throw rejectTarget();
        if (target === "OWNER") targetAccountId = listing.ownerId;
      }
      const duplicate = await tx.report.findFirst({
        where: { reporterId, listingId: id, target, targetAccountId, status: "OPEN" }, select: { id: true, status: true },
      });
      return duplicate ?? tx.report.create({
        data: { reporterId, listingId: id, target, targetAccountId, reason, evidenceText }, select: { id: true, status: true },
      });
    }, { isolationLevel: "ReadCommitted" });
  }

  async list(viewer: Viewer, raw: unknown) {
    requireRole(viewer, "ADMINISTRATOR");
    const { page, status } = reportsQuery(raw);
    const pageSize = 20;
    const db = this.database.client;
    const where = { status };
    const [rows, total] = await db.$transaction([
      db.report.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize, select: reportSelect,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
      db.report.count({ where }),
    ]);
    return { items: rows.map(reportView), total, page, pageSize };
  }

  async close(viewer: Viewer, rawId: unknown, body: unknown) {
    requireRole(viewer, "ADMINISTRATOR");
    const id = listingId(rawId);
    const { status, resolution, releaseReservation } = resolutionInput(body);
    return this.database.client.$transaction(async tx => {
      const actor = await activeAccount(tx, viewer);
      const report = await tx.report.findUnique({
        where: { id }, select: { reservationId: true, targetAccountId: true, listing: { select: { id: true, ownerId: true } } },
      });
      if (!report) throw new NotFoundException("Raportarea nu a fost găsită.");
      if (report.reservationId) await tx.$queryRaw`SELECT id FROM Listing WHERE id = ${report.listing.id} FOR UPDATE`;
      if (releaseReservation) {
        if (!report.reservationId) throw new InvalidInput("Această raportare nu privește o rezervare.");
        const reservation = await tx.reservation.findFirst({ where: { id: report.reservationId, listingId: report.listing.id } });
        const now = new Date();
        if (!reservation || reservationStatus(reservation.status, reservation.expiresAt, now, partialHandover(reservation)) !== "IN_REVIEW") {
          throw new ConflictException("Materialul nu mai este blocat pentru această clarificare.");
        }
        await tx.reservation.update({ where: { id: reservation.id }, data: { status: "CANCELLED", cancelledAt: now } });
      }
      const changed = await tx.report.updateMany({
        where: { id, status: "OPEN" }, data: { status, resolution, closedAt: new Date() },
      });
      if (!changed.count) throw new ConflictException("Raportarea a fost deja soluționată.");
      await tx.administrativeAction.create({
        data: {
          reportId: id, accountId: report.targetAccountId ?? report.listing.ownerId, listingId: report.listing.id,
          action: releaseReservation ? "ELIBERARE_REZERVARE" : status === "RESOLVED" ? "SOLUTIONARE_RAPORT" : "RESPINGERE_RAPORT", actor, reason: resolution,
        },
      });
      return reportView(await tx.report.findUniqueOrThrow({ where: { id }, select: reportSelect }));
    }, { isolationLevel: "ReadCommitted" });
  }

}

@Controller()
export class ReportsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Reports) private readonly reports: Reports,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Post("reports")
  async create(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.reports.create(await this.auth.session(listingSessionCookie(request)), body);
  }

  @Get("admin/reports")
  async list(@Req() request: Request, @Query() query: Record<string, unknown>) {
    return this.reports.list(await this.auth.verifyAdministrator(listingSessionCookie(request)), query);
  }

  @Patch("admin/reports/:id")
  async close(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.reports.close(await this.auth.verifyAdministrator(listingSessionCookie(request)), id, body);
  }
}
