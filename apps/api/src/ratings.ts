import { Body, ConflictException, Controller, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, Post, Req } from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { listingId } from "./listings-input.js";
import type { ListingViewer } from "./listings.js";
import { InvalidInput } from "./security.js";
import { ratingInput, validateScore } from "./ratings-input.js";

async function verifiedStudent(db: Prisma.TransactionClient, viewer: ListingViewer) {
  if (viewer.role !== "STUDENT") throw new ForbiddenException("Evaluările sunt disponibile pentru studenți.");
  const evaluator = await db.account.findFirst({
    where: { email: viewer.email, role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null },
    select: { id: true },
  });
  if (!evaluator) throw new ForbiddenException("Contul nu permite această operațiune.");
  return evaluator;
}

async function participant(db: Prisma.TransactionClient, viewer: ListingViewer, id: string) {
  const evaluator = await verifiedStudent(db, viewer);
  const reservation = await db.reservation.findFirst({
    where: { id, OR: [{ borrowerId: evaluator.id }, { listing: { ownerId: evaluator.id } }] },
    select: {
      id: true, status: true, ownerConfirmedAt: true, borrowerConfirmedAt: true, deliveredAt: true,
      borrowerId: true, listing: { select: { ownerId: true } },
    },
  });
  if (!reservation) throw new NotFoundException("Rezervarea nu a fost găsită.");
  const ready = reservation.status === "DELIVERED" && Boolean(reservation.ownerConfirmedAt &&
    reservation.borrowerConfirmedAt && reservation.deliveredAt);
  const recipientId = reservation.borrowerId === evaluator.id ? reservation.listing.ownerId : reservation.borrowerId;
  return { ready, evaluatorId: evaluator.id, recipientId };
}

@Injectable()
export class Ratings {
  constructor(@Inject(Database) private readonly db: Database) {}

  async status(value: unknown, viewer: ListingViewer) {
    const reservationId = listingId(value);
    const { ready, evaluatorId } = await participant(this.db.client, viewer, reservationId);
    const existing = await this.db.client.rating.findUnique({
      where: { reservationId_evaluatorId: { reservationId, evaluatorId } },
      select: { score: true },
    });
    return { canRate: ready && !existing, givenScore: existing?.score ?? null };
  }

  async create(body: unknown, viewer: ListingViewer) {
    const { reservationId, score } = ratingInput(body);
    return this.db.client.$transaction(async (tx) => {
      const { ready, evaluatorId, recipientId } = await participant(tx, viewer, reservationId);
      if (!ready) throw new ConflictException("Poți evalua după ce ambii participanți confirmă predarea.");
      const saved = await tx.rating.createMany({
        data: { reservationId, evaluatorId, recipientId, score },
        skipDuplicates: true,
      });
      if (saved.count === 0) throw new ConflictException("Ai evaluat deja acest participant pentru rezervarea respectivă.");
      return { canRate: false, givenScore: score };
    });
  }

  async exchangeStatus(value: unknown, viewer: ListingViewer) {
    const exchangeId = listingId(value);
    const db = this.db.client;
    const evaluator = await verifiedStudent(db, viewer);
    const proposal = await db.exchangeProposal.findFirst({
      where: { id: exchangeId, legs: { some: { ownerId: evaluator.id } } },
      select: { status: true, legs: {
        where: { ownerId: { not: evaluator.id } }, orderBy: { position: "asc" },
        select: { position: true, ownerId: true, listing: { select: { title: true } } },
      } },
    });
    if (!proposal) throw new NotFoundException("Schimbul nu a fost găsit.");
    if (proposal.status !== "DELIVERED") return { items: [] };
    const votes = await db.rating.findMany({ where: { exchangeId, evaluatorId: evaluator.id }, select: { recipientId: true, score: true } });
    return { items: proposal.legs.map(leg => ({
      position: leg.position, title: leg.listing.title, givenScore: votes.find(vote => vote.recipientId === leg.ownerId)?.score ?? null,
    })) };
  }

  async exchangeCreate(value: unknown, position: string, body: unknown, viewer: ListingViewer) {
    const exchangeId = listingId(value);
    if (!/^[012]$/.test(position) || !body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 1 || !Object.hasOwn(body, "score")) {
      throw new InvalidInput("Alege participantul și nota pentru acest schimb.");
    }
    const score = validateScore((body as { score: unknown }).score);
    return this.db.client.$transaction(async tx => {
      const evaluator = await verifiedStudent(tx, viewer);
      const proposal = await tx.exchangeProposal.findFirst({
        where: { id: exchangeId, legs: { some: { ownerId: evaluator.id } } },
        select: { status: true, legs: { where: { position: Number(position), ownerId: { not: evaluator.id } }, select: { ownerId: true } } },
      });
      if (!proposal) throw new NotFoundException("Schimbul nu a fost găsit.");
      if (proposal.status !== "DELIVERED") throw new ConflictException("Poți evalua după finalizarea schimbului.");
      if (!proposal.legs[0]) throw new NotFoundException("Participantul nu a fost găsit.");
      const saved = await tx.rating.createMany({
        data: { exchangeId, evaluatorId: evaluator.id, recipientId: proposal.legs[0].ownerId, score }, skipDuplicates: true,
      });
      if (!saved.count) throw new ConflictException("Ai evaluat deja acest participant.");
      return { givenScore: score };
    });
  }

  async listing(value: unknown, viewer: ListingViewer) {
    const id = listingId(value);
    const listing = await this.db.client.listing.findFirst({
      where: viewer.role === "ADMINISTRATOR" ? { id } : { id, OR: [{ status: "ACTIVE", entry: { active: true } }, { owner: { email: viewer.email } }] },
      select: { ownerId: true },
    });
    if (!listing) throw new NotFoundException("Anunțul nu a fost găsit.");
    const result = await this.db.client.rating.aggregate({
      where: { recipientId: listing.ownerId },
      _avg: { score: true },
      _count: { score: true },
    });
    return { average: result._avg.score, count: result._count.score };
  }
}

@Controller("ratings")
export class RatingsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Ratings) private readonly ratings: Ratings,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get("listing/:listingId")
  async listing(@Param("listingId") id: string, @Req() request: Request) {
    return this.ratings.listing(id, await this.auth.session(listingSessionCookie(request)));
  }

  @Get("exchange/:id")
  async exchangeStatus(@Param("id") id: string, @Req() request: Request) {
    return this.ratings.exchangeStatus(id, await this.auth.session(listingSessionCookie(request)));
  }

  @Post("exchange/:id/:position")
  async exchangeCreate(@Param("id") id: string, @Param("position") position: string, @Body() body: unknown, @Req() request: Request) {
    listingCsrf(request, this.config);
    return this.ratings.exchangeCreate(id, position, body, await this.auth.session(listingSessionCookie(request)));
  }

  @Get(":reservationId")
  async status(@Param("reservationId") id: string, @Req() request: Request) {
    return this.ratings.status(id, await this.auth.session(listingSessionCookie(request)));
  }

  @Post()
  async create(@Body() body: unknown, @Req() request: Request) {
    listingCsrf(request, this.config);
    return this.ratings.create(body, await this.auth.session(listingSessionCookie(request)));
  }
}
