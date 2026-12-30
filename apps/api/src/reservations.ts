import { Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, Inject, Injectable, NotFoundException, Param, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { listingId } from "./listings-input.js";
import type { ListingViewer } from "./listings.js";
import { reservationStatus } from "./reservation-rules.js";
import { hourMs, readPlatformSettings } from "./platform-settings.js";
import { exchangeHold } from "./exchange-cycles.js";
import { InvalidInput } from "./security.js";

const include = { listing: { select: { id: true, title: true, ownerId: true } } } satisfies Prisma.ReservationInclude;
type ReservationRow = Prisma.ReservationGetPayload<{ include: typeof include }>;

function display(row: ReservationRow, accountId: string) {
  return {
    id: row.id,
    listingId: row.listing.id,
    title: row.listing.title,
    role: row.listing.ownerId === accountId ? "OWNER" as const : "BORROWER" as const,
    status: reservationStatus(row.status, row.expiresAt),
    expiresAt: row.expiresAt,
    ownerConfirmed: Boolean(row.ownerConfirmedAt),
    borrowerConfirmed: Boolean(row.borrowerConfirmedAt),
  };
}

function missing(): never {
  throw new NotFoundException("Rezervarea nu a fost găsită.");
}

async function student(db: Prisma.TransactionClient, viewer: ListingViewer) {
  if (viewer.role !== "STUDENT") throw new ForbiddenException("Rezervările sunt disponibile pentru studenți.");
  const account = await db.account.findFirst({
    where: { email: viewer.email, role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null },
    select: { id: true },
  });
  if (!account) throw new ForbiddenException("Contul nu permite această operațiune.");
  return account.id;
}

async function lockListing(tx: Prisma.TransactionClient, id: string) {
  // Toate tranzițiile pentru un material se serializează pe același rând InnoDB.
  const [listing] = await tx.$queryRaw<{ ownerId: string; status: string; entryId: string }[]>
    `SELECT ownerId, status, entryId FROM Listing WHERE id = ${id} FOR UPDATE`;
  return listing;
}

@Injectable()
export class Reservations {
  constructor(@Inject(Database) private readonly database: Database) {}

  async list(viewer: ListingViewer) {
    const db = this.database.client;
    const accountId = await student(db, viewer);
    const now = new Date();
    const where = { OR: [{ borrowerId: accountId }, { listing: { ownerId: accountId } }] };
    const [active, totalActive, history] = await db.$transaction([
      db.reservation.findMany({ where: { ...where, status: "ACTIVE", expiresAt: { gt: now } },
        include, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }),
      db.reservation.count({ where: { ...where, status: "ACTIVE", expiresAt: { gt: now } } }),
      db.reservation.findMany({ where: { ...where, AND: [{ OR: [{ status: { not: "ACTIVE" } }, { expiresAt: { lte: now } }] }] },
        include, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }),
    ]);
    return { items: [...active, ...history].map(row => display(row, accountId)), totalActive };
  }

  async create(inputId: unknown, viewer: ListingViewer) {
    const id = listingId(inputId);
    return this.database.client.$transaction(async tx => {
      const listing = await lockListing(tx, id);
      const accountId = await student(tx, viewer);
      if (!listing || listing.status !== "ACTIVE" || !await tx.curriculumEntry.findFirst({ where: { id: listing.entryId, active: true }, select: { id: true } })) throw new NotFoundException("Anunțul nu este disponibil.");
      if (listing.ownerId === accountId) throw new InvalidInput("Nu îți poți rezerva propriul material.");
      const now = new Date();
      if (await tx.exchangeLeg.findFirst({ where: { listingId: id, ...exchangeHold(now) }, select: { listingId: true } })) {
        throw new ConflictException("Materialul este inclus într-un schimb circular.");
      }
      const active = await tx.reservation.findFirst({
        where: { listingId: id, status: "ACTIVE", expiresAt: { gt: now } }, include,
      });
      if (active) {
        if (active.borrowerId === accountId) return display(active, accountId);
        throw new ConflictException("Materialul are deja o rezervare activă.");
      }
      const { reservationHours } = await readPlatformSettings(tx);
      return display(await tx.reservation.create({ data: {
        listingId: id, borrowerId: accountId, expiresAt: new Date(now.getTime() + reservationHours * hourMs),
      }, include }), accountId);
    }, { isolationLevel: "ReadCommitted" });
  }

  async transition(inputId: unknown, action: "cancel" | "confirm", viewer: ListingViewer) {
    const id = listingId(inputId);
    return this.database.client.$transaction(async tx => {
      const target = await tx.reservation.findUnique({ where: { id }, select: { listingId: true } });
      if (!target) missing();
      await lockListing(tx, target.listingId);
      const accountId = await student(tx, viewer);
      const row = await tx.reservation.findUniqueOrThrow({ where: { id }, include });
      const isOwner = row.listing.ownerId === accountId;
      if (!isOwner && row.borrowerId !== accountId) missing();
      if ((action === "cancel" && row.status === "CANCELLED") || (action === "confirm" && row.status === "DELIVERED")) {
        return display(row, accountId);
      }
      const now = new Date();
      if (reservationStatus(row.status, row.expiresAt, now) !== "ACTIVE") {
        throw new ConflictException("Rezervarea nu mai este activă.");
      }
      if (action === "cancel") {
        if (row.ownerConfirmedAt || row.borrowerConfirmedAt) {
          throw new ConflictException("Rezervarea nu se mai poate anula după prima confirmare a predării.");
        }
        return display(await tx.reservation.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: now }, include }), accountId);
      }

      const ownerConfirmedAt = row.ownerConfirmedAt ?? (isOwner ? now : null);
      const borrowerConfirmedAt = row.borrowerConfirmedAt ?? (!isOwner ? now : null);
      const delivered = ownerConfirmedAt !== null && borrowerConfirmedAt !== null;
      const changed = await tx.reservation.update({
        where: { id }, data: { ownerConfirmedAt, borrowerConfirmedAt,
          ...(delivered ? { status: "DELIVERED", deliveredAt: now } : {}),
        }, include,
      });
      if (delivered) await tx.listing.update({ where: { id: row.listingId }, data: { status: "DELIVERED" } });
      return display(changed, accountId);
    }, { isolationLevel: "ReadCommitted" });
  }
}

@Controller("reservations")
export class ReservationsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Reservations) private readonly reservations: Reservations,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async list(@Req() request: Request) {
    return this.reservations.list(await this.auth.session(listingSessionCookie(request)));
  }

  @Post()
  async create(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Object.keys(body).length !== 1 || !Object.hasOwn(body, "listingId")) {
      throw new InvalidInput("Alege materialul pentru rezervare.");
    }
    const { listingId: id } = body as { listingId: unknown };
    return this.reservations.create(id, await this.auth.session(listingSessionCookie(request)));
  }

  @Post(":id/cancel")
  @HttpCode(200)
  async cancel(@Req() request: Request, @Param("id") id: string) {
    listingCsrf(request, this.config);
    return this.reservations.transition(id, "cancel", await this.auth.session(listingSessionCookie(request)));
  }

  @Post(":id/confirm")
  @HttpCode(200)
  async confirm(@Req() request: Request, @Param("id") id: string) {
    listingCsrf(request, this.config);
    return this.reservations.transition(id, "confirm", await this.auth.session(listingSessionCookie(request)));
  }
}
