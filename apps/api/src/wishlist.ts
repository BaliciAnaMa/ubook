import {
  Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, Injectable,
  NotFoundException, OnApplicationBootstrap, OnModuleDestroy, Param, Patch, Post, Query, Req,
} from "@nestjs/common";
import { setTimeout as delay } from "node:timers/promises";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { InvalidInput } from "./security.js";

const pageSize = 20;
const interval = 60_000;
const selectItem = {
  id: true, entryId: true, keyword: true, createdAt: true,
  entry: { select: { active: true, discipline: { select: { id: true, name: true } } } },
} as const satisfies Prisma.WishlistItemSelect;
type Item = Prisma.WishlistItemGetPayload<{ select: typeof selectItem }>;
type Viewer = Awaited<ReturnType<Auth["session"]>>;

export function wishlistId(value: unknown) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) {
    throw new InvalidInput("Identificator nevalid.");
  }
  return value.toLowerCase();
}

export function wishlistInput(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new InvalidInput("Preferința nu este validă.");
  const data = body as Record<string, unknown>;
  if (Object.keys(data).some(key => key !== "entryId" && key !== "keyword")) {
    throw new InvalidInput("Preferința conține câmpuri nepermise.");
  }
  const keyword = data.keyword ?? "";
  if (typeof keyword !== "string" || keyword.length > 120 || !keyword.isWellFormed() || /[\u0000-\u001f]/.test(keyword)) {
    throw new InvalidInput("Cuvântul-cheie trebuie să aibă maximum 120 de caractere.");
  }
  const normalized = keyword.trim().replace(/\s+/gu, " ").toLowerCase().normalize("NFC");
  if (normalized.length > 120) throw new InvalidInput("Cuvântul-cheie trebuie să aibă maximum 120 de caractere.");
  return { entryId: wishlistId(data.entryId), keyword: normalized };
}

export function notificationPage(page: unknown) {
  if (page === undefined || page === "") return 1;
  if (typeof page !== "string" || !/^[1-9]\d{0,3}$/.test(page) || Number(page) > 1000) {
    throw new InvalidInput("Pagina notificărilor nu este validă.");
  }
  return Number(page);
}

function wishlistView(item: Item) {
  const { entry, ...rest } = item;
  return { ...rest, active: entry.active, discipline: entry.discipline };
}

function retryable(error: unknown) {
  const value = error as { code?: string; meta?: { code?: string } } | null;
  return value?.code === "P2034" || (value?.code === "P2010" && ["1213", "1205"].includes(String(value.meta?.code ?? "")));
}

export async function matchWishlists(db: Database["client"]) {
  for (let attempt = 0; ; attempt++) {
    try {
      // Jobul caută doar diferența. Cheia unică acoperă simultaneitatea dintre procese.
      return await db.$transaction(tx => tx.$executeRaw`
        INSERT INTO MatchNotification (id, ownerId, listingId, createdAt)
        SELECT UUID(), w.ownerId, l.id, UTC_TIMESTAMP(3)
        FROM WishlistItem AS w
        JOIN Account AS seeker ON seeker.id = w.ownerId
        JOIN CurriculumEntry AS e ON e.id = w.entryId
        JOIN Listing AS l ON l.entryId = e.id
        LEFT JOIN MatchNotification AS existing ON existing.ownerId = w.ownerId AND existing.listingId = l.id
        WHERE e.active = TRUE AND seeker.role = 'STUDENT' AND seeker.suspendedAt IS NULL
          AND seeker.verifiedAt IS NOT NULL AND l.status = 'ACTIVE'
          AND l.ownerId <> w.ownerId AND existing.id IS NULL
          AND (w.keyword = '' OR LOCATE(w.keyword, l.title) > 0)
        GROUP BY w.ownerId, l.id
        ORDER BY w.ownerId, l.id
        LIMIT 500
        ON DUPLICATE KEY UPDATE id = MatchNotification.id
      `, { isolationLevel: "ReadCommitted" });
    } catch (error) {
      if (attempt >= 3 || !retryable(error)) throw error;
      await delay(25 * (attempt + 1) + Math.floor(Math.random() * 25));
    }
  }
}

@Injectable()
export class WishlistMatcher implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;

  constructor(@Inject(Database) private readonly database: Database) {}

  onApplicationBootstrap() {
    const run = () => {
      if (this.running) return;
      this.running = matchWishlists(this.database.client)
        .then(() => undefined)
        .catch(() => console.error("Potrivirea listei de dorințe UBook a eșuat."))
        .finally(() => { this.running = undefined; });
    };
    this.timer = setInterval(run, interval);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
}

@Injectable()
export class WishlistService {
  constructor(@Inject(Database) private readonly database: Database) {}

  private async owner(viewer: Viewer) {
    if (viewer.role !== "STUDENT") throw new ForbiddenException("Această zonă este disponibilă studenților.");
    const owner = await this.database.client.account.findFirst({
      where: { email: viewer.email, role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null }, select: { id: true },
    });
    if (!owner) throw new ForbiddenException("Această zonă este disponibilă studenților cu cont activ.");
    return owner.id;
  }

  async list(viewer: Viewer) {
    const ownerId = await this.owner(viewer);
    const items = await this.database.client.wishlistItem.findMany({
      where: { ownerId }, select: selectItem, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { items: items.map(wishlistView) };
  }

  async create(viewer: Viewer, body: unknown) {
    const ownerId = await this.owner(viewer);
    const data = { ownerId, ...wishlistInput(body) };
    const db = this.database.client;
    const where = { ownerId_entryId_keyword: data };
    // Aceeași blocare serializează preferințele duplicate ale aceluiași student.
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Account WHERE id = ${ownerId} FOR UPDATE`;
      if (!await tx.curriculumEntry.findFirst({ where: { id: data.entryId, active: true }, select: { id: true } })) {
        throw new NotFoundException("Disciplina nu este disponibilă.");
      }
      const found = await tx.wishlistItem.findUnique({ where, select: selectItem });
      if (found) return wishlistView(found);
      return wishlistView(await tx.wishlistItem.create({ data, select: selectItem }));
    });
  }

  async remove(viewer: Viewer, id: string) {
    const ownerId = await this.owner(viewer);
    const removed = await this.database.client.wishlistItem.deleteMany({ where: { ownerId, id: wishlistId(id) } });
    if (!removed.count) throw new NotFoundException("Preferința nu a fost găsită.");
  }

  async notifications(viewer: Viewer, rawPage: unknown) {
    const ownerId = await this.owner(viewer);
    const page = notificationPage(rawPage);
    const where = { ownerId };
    const db = this.database.client;
    const [rows, total, unread] = await db.$transaction([
      db.matchNotification.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: {
          id: true, listingId: true, readAt: true, createdAt: true,
          listing: { select: { title: true, status: true, entry: { select: { active: true } } } },
        },
      }),
      db.matchNotification.count({ where }),
      db.matchNotification.count({ where: { ...where, readAt: null } }),
    ]);
    const items = rows.map(({ listing, ...row }) => {
      const available = listing.status === "ACTIVE" && listing.entry.active;
      return { ...row, available, title: available ? listing.title : null };
    });
    return { items, total, page, pageSize, unread };
  }

  async markRead(viewer: Viewer, id: string) {
    const ownerId = await this.owner(viewer);
    const where = { id: wishlistId(id), ownerId };
    const db = this.database.client;
    const updated = await db.matchNotification.updateMany({ where: { ...where, readAt: null }, data: { readAt: new Date() } });
    if (!updated.count && !await db.matchNotification.findFirst({ where, select: { id: true } })) {
      throw new NotFoundException("Notificarea nu a fost găsită.");
    }
  }
}

@Controller()
export class WishlistController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(WishlistService) private readonly wishlist: WishlistService,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get("wishlist")
  async list(@Req() request: Request) {
    return this.wishlist.list(await this.auth.session(listingSessionCookie(request)));
  }

  @Post("wishlist")
  async create(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.wishlist.create(await this.auth.session(listingSessionCookie(request)), body);
  }

  @Delete("wishlist/:id")
  @HttpCode(204)
  async remove(@Req() request: Request, @Param("id") id: string) {
    listingCsrf(request, this.config);
    await this.wishlist.remove(await this.auth.session(listingSessionCookie(request)), id);
  }

  @Get("notifications")
  async notifications(@Req() request: Request, @Query("page") page: unknown) {
    return this.wishlist.notifications(await this.auth.session(listingSessionCookie(request)), page);
  }

  @Patch("notifications/:id/read")
  @HttpCode(204)
  async markRead(@Req() request: Request, @Param("id") id: string) {
    listingCsrf(request, this.config);
    await this.wishlist.markRead(await this.auth.session(listingSessionCookie(request)), id);
  }
}
