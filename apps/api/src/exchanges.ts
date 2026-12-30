import { createHash } from "node:crypto";
import { Body, ConflictException, Controller, ForbiddenException, Get, Inject, Injectable, NotFoundException, OnApplicationBootstrap, OnModuleDestroy, Param, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import { exchangeHold, findExchangeCycles, type ExchangeEdge } from "./exchange-cycles.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { listingId } from "./listings-input.js";
import type { ListingViewer } from "./listings.js";
import { holdingReservations } from "./reservation-rules.js";
import { InvalidInput } from "./security.js";
import { hourMs, readPlatformSettings } from "./platform-settings.js";

const include = {
  legs: { orderBy: { position: "asc" }, include: { listing: { select: { id: true, title: true } } } },
} as const satisfies Prisma.ExchangeProposalInclude;
type Proposal = Prisma.ExchangeProposalGetPayload<{ include: typeof include }>;

async function lockListings(tx: Prisma.TransactionClient, ids: string[]) {
  for (const id of ids.toSorted()) {
    await tx.$queryRaw`SELECT id FROM Listing WHERE id = ${id} FOR UPDATE`;
  }
}

function signature(cycle: readonly ExchangeEdge[]) {
  return createHash("sha256").update(JSON.stringify(cycle.map(edge => [edge.from, edge.to, edge.listingId]))).digest("hex");
}

function output(row: Proposal, ownerId: string) {
  const index = row.legs.findIndex(leg => leg.ownerId === ownerId);
  const mine = row.legs[index];
  const incoming = row.legs[(index + row.legs.length - 1) % row.legs.length];
  return {
    materials: row.legs.map(leg => leg.listing.title), current: index,
    id: row.id, status: row.status === "PENDING" && row.expiresAt <= new Date() ? "EXPIRED" : row.status,
    expiresAt: row.expiresAt, participants: row.legs.length,
    confirmed: row.legs.filter(leg => leg.acceptedAt).length,
    accepted: Boolean(mine.acceptedAt), unread: !mine.notificationReadAt,
    give: mine.listing.title, receive: incoming.listing.title,
    sent: Boolean(mine.sentAt), received: Boolean(incoming.receivedAt),
    cancelVotes: row.legs.filter(leg => leg.cancelRequestedAt).length,
    cancellationVoted: Boolean(mine.cancelRequestedAt),
    handoverStarted: row.legs.some(leg => leg.sentAt || leg.receivedAt),
    inDispute: Boolean(row.disputeAt) && row.status === "ACCEPTED",
  };
}

@Injectable()
export class Exchanges implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;
  constructor(@Inject(Database) private readonly database: Database) {}

  onApplicationBootstrap() {
    this.timer = setInterval(() => {
      if (this.running) return;
      this.running = this.tick().catch(() => console.error("Jobul schimburilor UBook nu a putut rula."))
        .finally(() => { this.running = undefined; });
    }, 60_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }

  async tick() {
    const db = this.database.client;
    const now = new Date();
    await db.$transaction(async tx => {
      const expired = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM ExchangeProposal WHERE status='PENDING' AND expiresAt<=${now}
        ORDER BY expiresAt LIMIT 100 FOR UPDATE
      `;
      if (!expired.length) return;
      const ids = expired.map(item => item.id);
      await tx.exchangeProposal.updateMany({ where: { id: { in: ids } }, data: { status: "EXPIRED" } });
      await tx.exchangeLeg.updateMany({ where: { proposalId: { in: ids } }, data: { notificationReadAt: null } });
    }, { isolationLevel: "ReadCommitted" });
    const edges = await db.$queryRaw<ExchangeEdge[]>`
      SELECT DISTINCT l.ownerId AS \`from\`, w.ownerId AS \`to\`, l.id AS listingId
      FROM WishlistItem w
      JOIN Listing l ON l.entryId = w.entryId AND l.kind = 'EXCHANGE' AND l.status = 'ACTIVE'
      JOIN Account donor ON donor.id = l.ownerId
      JOIN Account recipient ON recipient.id = w.ownerId
      JOIN CurriculumEntry e ON e.id = w.entryId AND e.active = TRUE
      WHERE l.ownerId <> w.ownerId AND (w.keyword = '' OR LOCATE(w.keyword, l.title) > 0)
        AND donor.role = 'STUDENT' AND donor.suspendedAt IS NULL AND donor.verifiedAt IS NOT NULL
        AND recipient.role = 'STUDENT' AND recipient.suspendedAt IS NULL AND recipient.verifiedAt IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM Reservation r WHERE r.listingId=l.id AND r.status='ACTIVE' AND (r.expiresAt>${now} OR r.ownerConfirmedAt IS NOT NULL OR r.borrowerConfirmedAt IS NOT NULL))
        AND NOT EXISTS (SELECT 1 FROM ExchangeLeg el JOIN ExchangeProposal p ON p.id=el.proposalId
          WHERE el.listingId=l.id AND (p.status='ACCEPTED' OR (p.status='PENDING' AND p.expiresAt>${now})))
      ORDER BY l.id, w.ownerId
      LIMIT 2500
    `;
    const { exchangeMaxLength } = await readPlatformSettings(db);
    const listingIds = [...new Set(edges.map(edge => edge.listingId))];
    const previous = listingIds.length ? await db.exchangeProposal.findMany({
      where: { legs: { some: { listingId: { in: listingIds } } } }, select: { signature: true },
    }) : [];
    const known = new Set(previous.map(item => item.signature));
    for (const cycle of findExchangeCycles(edges, exchangeMaxLength, 100, candidate => !known.has(signature(candidate)))) {
      await this.propose(cycle);
    }
  }

  private async propose(cycle: ExchangeEdge[]) {
    const db = this.database.client;
    const ids = cycle.map(edge => edge.listingId);
    const hash = signature(cycle);
    await db.$transaction(async tx => {
      await lockListings(tx, ids);
      if (await tx.exchangeProposal.findUnique({ where: { signature: hash }, select: { id: true } })) return;
      const now = new Date();
      const rows = await tx.listing.findMany({ where: {
        id: { in: ids }, kind: "EXCHANGE", status: "ACTIVE", entry: { active: true },
        owner: { role: "STUDENT", suspendedAt: null, verifiedAt: { not: null } },
        reservations: { none: holdingReservations(now) },
        exchangeLegs: { none: exchangeHold(now) },
      }, select: { id: true, ownerId: true } });
      if (rows.length !== ids.length || cycle.some(edge => !rows.some(row => row.id === edge.listingId && row.ownerId === edge.from))) return;
      const { exchangeMaxLength, exchangeConfirmationHours } = await readPlatformSettings(tx);
      if (cycle.length > exchangeMaxLength) return;
      await tx.exchangeProposal.create({ data: {
        signature: hash, expiresAt: new Date(now.getTime() + exchangeConfirmationHours * hourMs),
        legs: { createMany: { data: cycle.map((edge, position) => ({ ownerId: edge.from, listingId: edge.listingId, position })) } },
      } });
    }, { isolationLevel: "ReadCommitted" });
  }

  private async student(viewer: ListingViewer) {
    if (viewer.role !== "STUDENT") throw new ForbiddenException("Schimburile sunt disponibile studenților.");
    const account = await this.database.client.account.findFirst({
      where: { email: viewer.email, role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null }, select: { id: true },
    });
    if (!account) throw new ForbiddenException("Contul nu permite această operațiune.");
    return account.id;
  }

  async list(viewer: ListingViewer) {
    const ownerId = await this.student(viewer);
    const db = this.database.client;
    const where = { legs: { some: { ownerId } } };
    const pending = { status: "PENDING" as const, expiresAt: { gt: new Date() } };
    const [rows, totalPending] = await db.$transaction([
      db.exchangeProposal.findMany({ where, include, orderBy: { createdAt: "desc" }, take: 100 }),
      db.exchangeProposal.count({ where: { ...where, ...pending } }),
    ]);
    return { items: rows.map(row => output(row, ownerId)), totalPending };
  }

  async transition(viewer: ListingViewer, raw: string, action: string) {
    const id = listingId(raw);
    const ownerId = await this.student(viewer);
    if (!["accept", "refuse", "sent", "received", "read", "cancel", "dispute"].includes(action)) throw new NotFoundException();
    const db = this.database.client;
    return db.$transaction(async tx => {
      if (!await tx.exchangeLeg.findUnique({ where: { proposalId_ownerId: { proposalId: id, ownerId } }, select: { ownerId: true } })) throw new NotFoundException();
      const legs = await tx.exchangeLeg.findMany({ where: { proposalId: id }, select: { listingId: true } });
      await lockListings(tx, legs.map(leg => leg.listingId));
      await tx.$queryRaw`SELECT id FROM ExchangeProposal WHERE id=${id} FOR UPDATE`;
      const row = await tx.exchangeProposal.findUniqueOrThrow({ where: { id }, include });
      const now = new Date();
      const index = row.legs.findIndex(leg => leg.ownerId === ownerId);
      const mine = row.legs[index];
      const incoming = row.legs[(index + row.legs.length - 1) % row.legs.length];
      const mineKey = { proposalId_ownerId: { proposalId: id, ownerId } };

      const started = row.legs.some(leg => leg.sentAt || leg.receivedAt);
      async function notifyOthers() {
        await tx.exchangeLeg.updateMany({ where: { proposalId: id, ownerId: { not: ownerId } }, data: { notificationReadAt: null } });
      }
      if (action === "read") {
        await tx.exchangeLeg.update({ where: mineKey, data: { notificationReadAt: now } });
      } else if (row.status === "PENDING" && row.expiresAt > now && (action === "accept" || action === "refuse")) {
        if (action === "refuse") {
          await tx.exchangeProposal.update({ where: { id }, data: { status: "REFUSED" } });
          await tx.exchangeLeg.updateMany({ where: { proposalId: id, ownerId: { not: ownerId } }, data: { notificationReadAt: null } });
        } else {
          const valid = await tx.listing.count({ where: {
            id: { in: legs.map(leg => leg.listingId) }, status: "ACTIVE", entry: { active: true },
            owner: { role: "STUDENT", suspendedAt: null },
          } });
          if (valid !== legs.length) throw new ConflictException("Un material din propunere nu mai este disponibil.");
          await tx.exchangeLeg.update({ where: mineKey, data: { acceptedAt: mine.acceptedAt ?? now } });
          if (row.legs.every(leg => leg.ownerId === ownerId || leg.acceptedAt)) {
            await tx.exchangeProposal.update({ where: { id }, data: { status: "ACCEPTED" } });
            await tx.exchangeLeg.updateMany({ where: { proposalId: id, ownerId: { not: ownerId } }, data: { notificationReadAt: null } });
          }
        }
      } else if (row.status === "ACCEPTED" && action === "cancel" && !started && !row.disputeAt) {
        if (!mine.cancelRequestedAt) {
          await tx.exchangeLeg.update({ where: mineKey, data: { cancelRequestedAt: now } });
          if (row.legs.every(leg => leg.ownerId === ownerId || leg.cancelRequestedAt)) {
            await tx.exchangeProposal.update({ where: { id }, data: { status: "CANCELLED" } });
          }
          await notifyOthers();
        }
      } else if (row.status === "ACCEPTED" && action === "dispute" && started) {
        if (!row.disputeAt) {
          await tx.exchangeProposal.update({ where: { id }, data: { disputeAt: now } });
          await notifyOthers();
        }
      } else if (row.status === "ACCEPTED" && !row.disputeAt && (action === "sent" || action === "received")) {
        if (!started) {
          await tx.exchangeLeg.updateMany({ where: { proposalId: id, cancelRequestedAt: { not: null } }, data: { cancelRequestedAt: null } });
        }
        if (action === "sent") {
          await tx.exchangeLeg.update({ where: mineKey, data: { sentAt: mine.sentAt ?? now } });
        } else {
          await tx.exchangeLeg.update({ where: { proposalId_ownerId: { proposalId: id, ownerId: incoming.ownerId } },
            data: { receivedAt: incoming.receivedAt ?? now } });
        }
        if (!await tx.exchangeLeg.count({ where: { proposalId: id, OR: [{ sentAt: null }, { receivedAt: null }] } })) {
          await tx.listing.updateMany({ where: { id: { in: legs.map(leg => leg.listingId) } }, data: { status: "DELIVERED" } });
          await tx.exchangeProposal.update({ where: { id }, data: { status: "DELIVERED" } });
        }
      } else {
        throw new ConflictException("Starea schimbului nu permite această acțiune.");
      }
      return output(await tx.exchangeProposal.findUniqueOrThrow({ where: { id }, include }), ownerId);
    }, { isolationLevel: "ReadCommitted" });
  }

  async disputes() {
    const rows = await this.database.client.exchangeProposal.findMany({
      where: { status: "ACCEPTED", disputeAt: { not: null } }, include,
      orderBy: { disputeAt: "asc" }, take: 100,
    });
    return { items: rows.map(row => ({ id: row.id, disputeAt: row.disputeAt, materials: row.legs.map(leg => ({
      id: leg.listingId, title: leg.listing.title, sent: Boolean(leg.sentAt), received: Boolean(leg.receivedAt),
    })) })) };
  }

  async resolve(viewer: ListingViewer, inputId: string, input: unknown) {
    if (viewer.role !== "ADMINISTRATOR") throw new ForbiddenException("Această acțiune este rezervată administratorilor.");
    const id = listingId(inputId);
    const body = input as { deliveredIds?: unknown; reason?: unknown } | null;
    if (!body || Object.keys(body).length !== 2 || !Array.isArray(body.deliveredIds) || body.deliveredIds.length > 3 ||
      typeof body.reason !== "string" || !body.reason.trim() || body.reason.trim().length > 200) {
      throw new InvalidInput("Alege materialele predate definitiv și completează motivul soluției.");
    }
    const deliveredIds = body.deliveredIds.map(listingId);
    if (new Set(deliveredIds).size !== deliveredIds.length) throw new InvalidInput("Materialele selectate trebuie să fie distincte.");
    const reason = body.reason.trim();
    return this.database.client.$transaction(async tx => {
      const actor = await tx.account.findFirst({
        where: { email: viewer.email, role: "ADMINISTRATOR", suspendedAt: null, verifiedAt: { not: null } }, select: { id: true },
      });
      if (!actor) throw new ForbiddenException();
      const legs = await tx.exchangeLeg.findMany({ where: { proposalId: id }, select: { listingId: true, ownerId: true } });
      await lockListings(tx, legs.map(leg => leg.listingId));
      await tx.$queryRaw`SELECT id FROM ExchangeProposal WHERE id=${id} FOR UPDATE`;
      const proposal = await tx.exchangeProposal.findUnique({ where: { id }, select: { status: true, disputeAt: true } });
      if (!proposal) throw new NotFoundException();
      if (proposal.status !== "ACCEPTED" || !proposal.disputeAt) throw new ConflictException("Schimbul nu are o dispută deschisă.");
      if (deliveredIds.some(listingId => !legs.some(leg => leg.listingId === listingId))) throw new InvalidInput("Alege numai materiale din acest schimb.");
      const delivered = new Set(deliveredIds);
      await tx.listing.updateMany({ where: { id: { in: deliveredIds } }, data: { status: "DELIVERED" } });
      await tx.exchangeProposal.update({ where: { id }, data: { status: "RESOLVED" } });
      await tx.exchangeLeg.updateMany({ where: { proposalId: id }, data: { notificationReadAt: null } });
      await tx.administrativeAction.createMany({ data: legs.map(leg => ({
        accountId: leg.ownerId, listingId: leg.listingId, actor: actor.id, action: "SOLUTIONARE_SCHIMB",
        reason: (delivered.has(leg.listingId) ? "Material predat definitiv. " : "Blocare eliberată. ") + reason,
      })) });
      return { id, status: "RESOLVED" };
    }, { isolationLevel: "ReadCommitted" });
  }

}

@Controller()
export class ExchangesController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Exchanges) private readonly exchanges: Exchanges,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get("exchanges")
  async list(@Req() request: Request) {
    return this.exchanges.list(await this.auth.session(listingSessionCookie(request)));
  }

  @Post("exchanges/:id/:action")
  async transition(@Req() request: Request, @Param("id") id: string, @Param("action") action: string) {
    listingCsrf(request, this.config);
    return this.exchanges.transition(await this.auth.session(listingSessionCookie(request)), id, action);
  }

  @Get("admin/exchanges/disputes")
  async disputes(@Req() request: Request) {
    await this.auth.verifyAdministrator(listingSessionCookie(request));
    return this.exchanges.disputes();
  }

  @Post("admin/exchanges/disputes/:id/resolve")
  async resolve(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.exchanges.resolve(await this.auth.verifyAdministrator(listingSessionCookie(request)), id, body);
  }

}
