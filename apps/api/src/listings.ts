import { ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingId, listingInput, listingQuery, moderationInput } from "./listings-input.js";
import { exchangeHold } from "./exchange-cycles.js";
import { holdingReservations } from "./reservation-rules.js";
import { InvalidInput } from "./security.js";

export type ListingViewer = { email: string; role: "STUDENT" | "ADMINISTRATOR" };
const pageSize = 12;
export const listingInclude = {
  entry: { select: { discipline: { select: { id: true, name: true } } } },
  exchangeLegs: { where: { proposal: { status: { in: ["PENDING", "ACCEPTED"] } } }, select: { proposal: { select: { status: true, expiresAt: true } } } },
  reservations: { where: { status: "ACTIVE" }, select: { expiresAt: true, ownerConfirmedAt: true, borrowerConfirmedAt: true },
    orderBy: [{ ownerConfirmedAt: "desc" }, { borrowerConfirmedAt: "desc" }, { expiresAt: "desc" }], take: 1 },
  images: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, width: true, height: true } },
} satisfies Prisma.ListingInclude;
type ListingRow = Prisma.ListingGetPayload<{ include: typeof listingInclude }>;

export function listingView(row: ListingRow) {
  const { id, title, author, edition, description, condition, kind, category, priceCents, status, entryId, entry, images, createdAt, updatedAt } = row;
  return {
    id, title, author, edition, description, condition, kind, category, priceCents, status, entryId,
    discipline: entry.discipline,
    reserved: row.reservations.some(item => item.expiresAt.getTime() > Date.now() || item.ownerConfirmedAt || item.borrowerConfirmedAt) ||
      row.exchangeLegs.some(({ proposal }) => proposal.status === "ACCEPTED" || proposal.expiresAt.getTime() > Date.now()),
    images: images.map(image => ({ ...image, url: "/api/images/" + image.id })),
    createdAt, updatedAt,
  };
}

function notFound(): never {
  throw new NotFoundException("Anunțul nu a fost găsit.");
}

function student(viewer: ListingViewer) {
  if (viewer.role !== "STUDENT") throw new ForbiddenException("Doar studenții pot publica și gestiona propriile anunțuri.");
}

function administrator(viewer: ListingViewer) {
  if (viewer.role !== "ADMINISTRATOR") throw new ForbiddenException("Această acțiune este rezervată administratorilor.");
}

async function accountId(db: Prisma.TransactionClient, viewer: ListingViewer) {
  const account = await db.account.findFirst({ where: {
    email: viewer.email, role: viewer.role, suspendedAt: null, verifiedAt: { not: null },
  }, select: { id: true } });
  if (!account) throw new ForbiddenException("Contul nu permite această operațiune.");
  return account.id;
}

async function availableEntry(tx: Prisma.TransactionClient, id: string) {
  const [entry] = await tx.$queryRaw<{ active: boolean | number }[]>
    `SELECT active FROM CurriculumEntry WHERE id = ${id} FOR UPDATE`;
  if (!entry?.active) throw new InvalidInput("Alege o disciplină activă.");
}

async function ensureListingUnlocked(tx: Prisma.TransactionClient, id: string, ownerId: string) {
  const [listing] = await tx.$queryRaw<{ status: string }[]>
    `SELECT status FROM Listing WHERE id = ${id} AND ownerId = ${ownerId} FOR UPDATE`;
  if (!listing) notFound();
  if (await tx.reservation.findFirst({ where: { listingId: id, ...holdingReservations(new Date()) }, select: { id: true } })) {
    throw new ConflictException("Anunțul are o rezervare activă.");
  }
  if (await tx.exchangeLeg.findFirst({ where: { listingId: id, ...exchangeHold(new Date()) }, select: { listingId: true } })) {
    throw new ConflictException("Anunțul este inclus într-un schimb circular.");
  }
  return listing;
}

@Injectable()
export class Listings {
  constructor(@Inject(Database) private readonly database: Database) {}

  async list(query: Record<string, unknown>, audience: "catalog" | "mine" | "admin", viewer: ListingViewer) {
    if (audience === "admin") administrator(viewer);
    if (audience === "mine") student(viewer);
    const filters = listingQuery(query, audience !== "catalog");
    const db = this.database.client;
    const ownerId = audience === "mine" ? await accountId(db, viewer) : undefined;
    const where: Prisma.ListingWhereInput = {
      status: audience === "catalog" ? "ACTIVE" : filters.status,
      ownerId, kind: filters.kind, condition: filters.condition, category: filters.category,
      priceCents: filters.minPrice !== undefined || filters.maxPrice !== undefined ? { gte: filters.minPrice, lte: filters.maxPrice } : undefined,
      entryId: filters.entryId,
      entry: {
        active: audience === "catalog" ? true : undefined, year: filters.year, semester: filters.semester,
        plan: { programId: filters.programId, program: {
          code: filters.programCode, ...(filters.faculty ? { faculty: { name: filters.faculty } } : {}),
        } },
      },
    };
    if (filters.q) {
      const contains = filters.q;
      where.OR = [{ title: { contains } }, { author: { contains } }, { edition: { contains } },
        { description: { contains } }, { entry: { discipline: { name: { contains } } } }];
    }
    const newest: Prisma.ListingOrderByWithRelationInput[] = [{ createdAt: "desc" }, { id: "desc" }];
    const orderBy: Prisma.ListingOrderByWithRelationInput[] = filters.sort === "newest" ? newest :
      [{ priceCents: { sort: filters.sort === "price-asc" ? "asc" : "desc", nulls: "last" } }, ...newest];
    const [total, rows] = await db.$transaction([
      db.listing.count({ where }),
      db.listing.findMany({ where, orderBy, include: listingInclude, skip: (filters.page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: rows.map(listingView), total, page: filters.page, pageSize };
  }

  async detail(inputId: unknown, viewer: ListingViewer) {
    const id = listingId(inputId);
    const db = this.database.client;
    const visibility: Prisma.ListingWhereInput = viewer.role === "ADMINISTRATOR" ? {} : {
      OR: [{ status: "ACTIVE", entry: { active: true } }, { owner: { email: viewer.email } }],
    };
    const row = await db.listing.findFirst({ where: { id, ...visibility }, include: listingInclude });
    if (!row) notFound();
    const own = viewer.role === "STUDENT" && row.ownerId === await accountId(db, viewer);
    return { ...listingView(row), own };
  }

  async create(body: unknown, viewer: ListingViewer) {
    student(viewer);
    const data = listingInput(body);
    const db = this.database.client;
    return db.$transaction(async tx => {
      const ownerId = await accountId(tx, viewer);
      await availableEntry(tx, data.entryId);
      return listingView(await tx.listing.create({ data: { ...data, ownerId }, include: listingInclude }));
    });
  }

  async edit(inputId: unknown, body: unknown, viewer: ListingViewer) {
    student(viewer);
    const id = listingId(inputId);
    const data = listingInput(body);
    const db = this.database.client;
    return db.$transaction(async tx => {
      const ownerId = await accountId(tx, viewer);
      await ensureListingUnlocked(tx, id, ownerId);
      const previous = await tx.listing.findFirst({ where: { id, ownerId }, select: { entryId: true, status: true } });
      if (!previous) notFound();
      if (previous.status !== "ACTIVE") throw new ConflictException("Numai anunțurile active se pot edita.");
      if (data.entryId !== previous.entryId) await availableEntry(tx, data.entryId);
      const changed = await tx.listing.updateMany({ where: { id, ownerId, status: "ACTIVE" }, data });
      if (!changed.count) throw new ConflictException("Starea anunțului s-a schimbat. Reîncarcă pagina.");
      return listingView(await tx.listing.findUniqueOrThrow({ where: { id }, include: listingInclude }));
    }, { isolationLevel: "ReadCommitted" });
  }

  async withdraw(inputId: unknown, viewer: ListingViewer) {
    student(viewer);
    const id = listingId(inputId);
    const db = this.database.client;
    await db.$transaction(async tx => {
      const ownerId = await accountId(tx, viewer);
      const listing = await ensureListingUnlocked(tx, id, ownerId);
      if (listing.status === "DELIVERED") throw new ConflictException("Materialul a fost deja predat.");
      if (listing.status !== "WITHDRAWN") {
        await tx.listing.update({ where: { id }, data: { status: "WITHDRAWN" } });
      }
    }, { isolationLevel: "ReadCommitted" });
  }

  async moderate(inputId: unknown, body: unknown, viewer: ListingViewer) {
    administrator(viewer);
    const id = listingId(inputId);
    const { status, reason } = moderationInput(body);
    const previousStatus = status === "HIDDEN" ? "ACTIVE" : "HIDDEN";
    return this.database.client.$transaction(async tx => {
      const actor = await accountId(tx, viewer);
      const previous = await tx.listing.findUnique({ where: { id }, select: { ownerId: true } });
      if (!previous) notFound();
      const changed = await tx.listing.updateMany({ where: { id, status: previousStatus }, data: { status } });
      if (!changed.count) throw new ConflictException("Starea anunțului nu permite această acțiune.");
      await tx.administrativeAction.create({
        data: { accountId: previous.ownerId, listingId: id, actor, action: status === "HIDDEN" ? "ASCUNDERE_ANUNT" : "RESTABILIRE_ANUNT", reason },
      });
      return listingView(await tx.listing.findUniqueOrThrow({ where: { id }, include: listingInclude }));
    });
  }
}
