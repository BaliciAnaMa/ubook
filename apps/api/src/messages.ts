import { Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, HttpException, Inject, Injectable, NotFoundException, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { createHash } from "node:crypto";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { listingId as identifier } from "./listings-input.js";
import { InvalidInput } from "./security.js";

const pageSize = 30;
const maxMessagesPerMinute = 12;
type Viewer = Awaited<ReturnType<Auth["session"]>>;

function inputObject(body: unknown, keys: string[]) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(key => !keys.includes(key))) throw new InvalidInput("Datele mesajului nu sunt valide.");
  return body as Record<string, unknown>;
}

export function messageInput(body: unknown, start: true): { text: string; listingId: string };
export function messageInput(body: unknown, start?: false): { text: string };
export function messageInput(body: unknown, start = false) {
  const data = inputObject(body, start ? ["text", "listingId"] : ["text"]);
  if (typeof data.text !== "string" || !data.text.isWellFormed() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(data.text)) {
    throw new InvalidInput("Textul mesajului nu este valid.");
  }
  const text = data.text.trim();
  if (text.length === 0 || [...text].length > 2000) throw new InvalidInput("Scrie un mesaj de cel mult 2.000 de caractere.");
  return start ? { text, listingId: identifier(data.listingId) } : { text };
}

export function messagesReadInput(body: unknown) {
  const { messageIds } = inputObject(body, ["messageIds"]);
  if (!Array.isArray(messageIds) || messageIds.length < 1 || messageIds.length > pageSize) {
    throw new InvalidInput("Lista mesajelor citite nu este validă.");
  }
  return [...new Set(messageIds.map(identifier))];
}

export function messagePage(value: unknown) {
  if (value === undefined || value === "") return 1;
  if (typeof value !== "string" || !/^[1-9]\d{0,2}$/.test(value) || Number(value) > 500) {
    throw new InvalidInput("Pagina conversațiilor nu este validă.");
  }
  return Number(value);
}

export function conversationSearch(value: unknown) {
  if (value === undefined) return "";
  if (typeof value !== "string" || value.length > 120 || !value.isWellFormed() || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new InvalidInput("Căutarea conversațiilor nu este validă.");
  }
  return value.trim().replace(/ +/g, " ").normalize("NFC");
}

const participants = (accountId: string) => ({ OR: [{ ownerId: accountId }, { studentId: accountId }] });
const studentAccount = { role: "STUDENT", verifiedAt: { not: null }, suspendedAt: null } as const;
const selectMessage = { id: true, text: true, senderId: true, createdAt: true, readAt: true } as const;
const selectConversation = {
  id: true, listingId: true, ownerId: true, studentId: true, lastMessageAt: true,
  listing: { select: { title: true } },
} as const;

function peerView(thread: { id: string; ownerId: string }, viewerId: string) {
  const contactedOwner = thread.ownerId !== viewerId;
  const role = contactedOwner ? "Titularul anunțului" : "Student interesat";
  return { label: role + " · " + thread.id.slice(0, 4).toUpperCase(), initials: contactedOwner ? "TA" : "SI" };
}

function messageView({ senderId, ...message }: Prisma.ChatMessageGetPayload<{ select: typeof selectMessage }>, viewer: string) {
  return { ...message, own: senderId === viewer };
}

@Injectable()
export class Messages {
  constructor(@Inject(Database) private readonly database: Database) {}

  private async student(viewer: Viewer) {
    if (viewer.role !== "STUDENT") throw new ForbiddenException("Conversațiile private sunt disponibile studenților.");
    const account = await this.database.client.account.findFirst({
      where: { email: viewer.email, ...studentAccount }, select: { id: true },
    });
    if (!account) throw new ForbiddenException("Contul studentului nu este disponibil.");
    return account.id;
  }

  async unread(viewer: Viewer) {
    const accountId = await this.student(viewer);
    return { unread: await this.database.client.chatMessage.count({ where: { recipientId: accountId, readAt: null } }) };
  }

  async list(viewer: Viewer, rawPage: unknown, rawSearch?: unknown) {
    const accountId = await this.student(viewer);
    const search = conversationSearch(rawSearch);
    const where: Prisma.ChatConversationWhereInput = {
      ...participants(accountId),
      listing: search ? { title: { contains: search } } : undefined,
    };
    const page = messagePage(rawPage);
    const db = this.database.client;
    const [rows, total, unread] = await db.$transaction([
      db.chatConversation.findMany({
        where, select: {
          ...selectConversation,
          messages: { select: selectMessage, take: 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
        }, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ lastMessageAt: "desc" }, { id: "desc" }],
      }),
      db.chatConversation.count({ where }),
      db.chatMessage.count({ where: { recipientId: accountId, readAt: null } }),
    ]);
    const counts = rows.length ? await db.chatMessage.groupBy({
      by: ["conversationId"], where: { conversationId: { in: rows.map(row => row.id) }, recipientId: accountId, readAt: null },
      _count: { _all: true },
    }) : [];
    const byConversation = new Map(counts.map(row => [row.conversationId, row._count._all]));
    const items = rows.map(row => {
      const latest = row.messages[0];
      const characters = latest ? [...latest.text.replace(/\s+/gu, " ").trim()] : [];
      return {
        id: row.id, listingId: row.listingId, title: row.listing.title, peer: peerView(row, accountId),
        lastMessageAt: row.lastMessageAt, unread: byConversation.get(row.id) ?? 0,
        lastMessage: latest ? {
          text: characters.slice(0, 160).join("") + (characters.length > 160 ? "…" : ""),
          own: latest.senderId === accountId,
        } : null,
      };
    });
    return { items, total, page, pageSize, unread };
  }

  async detail(viewer: Viewer, id: string, rawPage: unknown) {
    const accountId = await this.student(viewer);
    const conversationId = identifier(id);
    const page = messagePage(rawPage);
    const db = this.database.client;
    const thread = await db.chatConversation.findFirst({ where: { id: conversationId, ...participants(accountId) }, select: selectConversation });
    if (!thread) throw new NotFoundException();
    const where = { conversationId };
    const [rows, total] = await db.$transaction([
      db.chatMessage.findMany({ where, select: selectMessage, skip: (page - 1) * pageSize, take: pageSize, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
      db.chatMessage.count({ where }),
    ]);
    return { id: thread.id, listingId: thread.listingId, title: thread.listing.title, peer: peerView(thread, accountId), items: rows.reverse().map(row => messageView(row, accountId)), total, page, pageSize };
  }

  private async limit(tx: Prisma.TransactionClient, accountId: string) {
    // Blocarea contorului evită blocarea încrucișată a cheilor externe ale participanților.
    const key = createHash("sha256").update("mesaje:" + accountId).digest("hex");
    await tx.$executeRaw`INSERT INTO AuthAttempt (\`key\`, windowStart, count)
      VALUES (${key}, CURRENT_TIMESTAMP(3), 0)
      ON DUPLICATE KEY UPDATE windowStart = CURRENT_TIMESTAMP(3)`;
    const [{ sent }] = await tx.$queryRaw<{ sent: bigint }[]>`
      SELECT COUNT(*) AS sent FROM ChatMessage
      WHERE senderId = ${accountId} AND createdAt >= CURRENT_TIMESTAMP(3) - INTERVAL 1 MINUTE`;
    if (sent >= maxMessagesPerMinute) throw new HttpException("Ai trimis prea multe mesaje. Încearcă din nou peste un minut.", 429);
  }

  private async append(tx: Prisma.TransactionClient, conversationId: string, senderId: string, recipientId: string, text: string) {
    const recipient = await tx.account.findFirst({ where: { id: recipientId, ...studentAccount }, select: { id: true } });
    if (!recipient) throw new ConflictException("Celălalt participant nu poate primi mesaje momentan.");
    // Actualizarea serializată a conversației păstrează ordinea chiar dacă ambii participanți trimit simultan.
    await tx.$executeRaw`UPDATE ChatConversation SET lastMessageAt = GREATEST(lastMessageAt, CURRENT_TIMESTAMP(3)) WHERE id = ${conversationId}`;
    const thread = await tx.chatConversation.findUniqueOrThrow({ where: { id: conversationId }, select: { lastMessageAt: true } });
    const message = await tx.chatMessage.create({
      data: { conversationId, senderId, recipientId, text, createdAt: thread.lastMessageAt }, select: selectMessage,
    });
    return messageView(message, senderId);
  }

  async start(viewer: Viewer, body: unknown) {
    const accountId = await this.student(viewer);
    const { listingId, text } = messageInput(body, true);
    return this.database.client.$transaction(async tx => {
      await this.limit(tx, accountId);
      const listing = await tx.listing.findFirst({
        where: { id: listingId, status: "ACTIVE", entry: { active: true } }, select: { id: true, ownerId: true },
      });
      if (!listing) throw new NotFoundException();
      if (listing.ownerId === accountId) throw new ConflictException("Nu poți începe o conversație despre propriul anunț.");
      const thread = await tx.chatConversation.upsert({
        where: { listingId_studentId: { listingId, studentId: accountId } },
        create: { listingId, ownerId: listing.ownerId, studentId: accountId }, update: {}, select: { id: true },
      });
      await this.append(tx, thread.id, accountId, listing.ownerId, text);
      return { conversationId: thread.id };
    }, { isolationLevel: "ReadCommitted" });
  }

  async send(viewer: Viewer, id: string, body: unknown) {
    const accountId = await this.student(viewer);
    const conversationId = identifier(id);
    const { text } = messageInput(body);
    return this.database.client.$transaction(async tx => {
      const thread = await tx.chatConversation.findFirst({ where: { id: conversationId, ...participants(accountId) }, select: selectConversation });
      if (!thread) throw new NotFoundException();
      await this.limit(tx, accountId);
      const recipientId = thread.ownerId === accountId ? thread.studentId : thread.ownerId;
      return this.append(tx, conversationId, accountId, recipientId, text);
    }, { isolationLevel: "ReadCommitted" });
  }

  async markRead(viewer: Viewer, id: string, body: unknown) {
    const accountId = await this.student(viewer);
    const conversationId = identifier(id);
    const messageIds = messagesReadInput(body);
    const db = this.database.client;
    if (!await db.chatConversation.findFirst({ where: { id: conversationId, ...participants(accountId) }, select: { id: true } })) {
      throw new NotFoundException();
    }
    await db.chatMessage.updateMany({ where: { conversationId, recipientId: accountId, readAt: null, id: { in: messageIds } }, data: { readAt: new Date() } });
  }
}

@Controller("messages/conversations")
export class MessagesController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Messages) private readonly messages: Messages,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async list(@Req() request: Request, @Query("page") page: unknown, @Query("q") search: unknown) {
    return this.messages.list(await this.auth.session(listingSessionCookie(request), { trackActivity: false }), page, search);
  }

  @Get("unread")
  async unread(@Req() request: Request) {
    return this.messages.unread(await this.auth.session(listingSessionCookie(request), { trackActivity: false }));
  }

  @Post()
  async start(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.messages.start(await this.auth.session(listingSessionCookie(request)), body);
  }

  @Get(":id")
  async detail(@Req() request: Request, @Param("id") id: string, @Query("page") page: unknown) {
    return this.messages.detail(await this.auth.session(listingSessionCookie(request), { trackActivity: false }), id, page);
  }

  @Post(":id")
  async send(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.messages.send(await this.auth.session(listingSessionCookie(request)), id, body);
  }

  @Patch(":id/read")
  @HttpCode(204)
  async read(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    await this.messages.markRead(await this.auth.session(listingSessionCookie(request), { trackActivity: false }), id, body);
  }
}
