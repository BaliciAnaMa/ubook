import { Body, Controller, ForbiddenException, Get, Inject, Injectable, Patch, Req } from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import type { Prisma } from "./generated/prisma/client.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { reservationDurationMs } from "./reservation-rules.js";
import { InvalidInput } from "./security.js";

const settingsId = 1;
export const hourMs = 3_600_000;
const fields = {
  reservationHours: true, exchangeConfirmationHours: true, exchangeMaxLength: true,
} as const;

function hours(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 720;
}

export function platformSettingsDefaults(environment: NodeJS.ProcessEnv = process.env) {
  const reservationHours = reservationDurationMs(environment.RESERVATION_HOURS) / hourMs;
  const exchangeConfirmationHours = Number(environment.EXCHANGE_CONFIRMATION_HOURS ?? 24);
  if (!hours(exchangeConfirmationHours)) throw new Error("Durata confirmării schimbului trebuie să fie între 1 și 720 de ore.");
  const max = environment.EXCHANGE_MAX_LENGTH ?? "3";
  if (max !== "2" && max !== "3") throw new Error("Lungimea maximă a schimbului trebuie să fie 2 sau 3.");
  return { reservationHours, exchangeConfirmationHours, exchangeMaxLength: max === "2" ? 2 as const : 3 as const };
}

export function platformSettingsInput(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 4 ||
      !["reservationHours", "exchangeConfirmationHours", "exchangeMaxLength", "reason"].every(key => Object.hasOwn(body, key))) {
    throw new InvalidInput("Trimite cele trei configurări și motivul modificării.");
  }
  const { reservationHours, exchangeConfirmationHours, exchangeMaxLength, reason } = body as Record<string, unknown>;
  if (!hours(reservationHours) || !hours(exchangeConfirmationHours)) {
    throw new InvalidInput("Termenele se exprimă în ore întregi, între 1 și 720.");
  }
  if (exchangeMaxLength !== 2 && exchangeMaxLength !== 3) {
    throw new InvalidInput("Alege maximum doi sau trei participanți la schimb.");
  }
  if (typeof reason !== "string" || !reason.isWellFormed() || /[\u0000-\u001f\u007f]/u.test(reason) || !reason.trim() || reason.trim().length > 120) {
    throw new InvalidInput("Completează motivul modificării în cel mult 120 de caractere.");
  }
  return { reservationHours, exchangeConfirmationHours, exchangeMaxLength, reason: reason.trim() };
}

export async function readPlatformSettings(db: Prisma.TransactionClient) {
  const configured = await db.platformConfiguration.findUnique({ where: { id: settingsId }, select: fields });
  if (!configured) return platformSettingsDefaults();
  return { ...configured, exchangeMaxLength: configured.exchangeMaxLength === 2 ? 2 as const : 3 as const };
}

@Injectable()
export class PlatformSettings {
  constructor(@Inject(Database) private readonly database: Database) {
    platformSettingsDefaults();
  }

  read() {
    return readPlatformSettings(this.database.client);
  }

  async write(email: string, body: unknown) {
    const { reservationHours, exchangeConfirmationHours, exchangeMaxLength, reason } = platformSettingsInput(body);
    return this.database.client.$transaction(async tx => {
      const [actor] = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM Account
        WHERE email = ${email} AND role = 'ADMINISTRATOR' AND verifiedAt IS NOT NULL AND suspendedAt IS NULL
        FOR UPDATE
      `;
      if (!actor) throw new ForbiddenException("Configurările pot fi modificate doar de un administrator activ.");
      await tx.$executeRaw`
        INSERT INTO PlatformConfiguration (id, reservationHours, exchangeConfirmationHours, exchangeMaxLength)
        VALUES (${settingsId}, ${reservationHours}, ${exchangeConfirmationHours}, ${exchangeMaxLength})
        ON DUPLICATE KEY UPDATE reservationHours = ${reservationHours},
          exchangeConfirmationHours = ${exchangeConfirmationHours}, exchangeMaxLength = ${exchangeMaxLength}
      `;
      await tx.administrativeAction.create({ data: {
        accountId: actor.id, actor: actor.id, action: "ACTUALIZARE_CONFIGURARI",
        reason: `Rezervare: ${reservationHours} h, schimb: ${exchangeConfirmationHours} h, maximum ${exchangeMaxLength} participanți. ${reason}`,
      } });
      return { reservationHours, exchangeConfirmationHours, exchangeMaxLength };
    }, { isolationLevel: "ReadCommitted" });
  }
}

@Controller("admin/settings")
export class PlatformSettingsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(PlatformSettings) private readonly settings: PlatformSettings,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async read(@Req() request: Request) {
    await this.auth.verifyAdministrator(listingSessionCookie(request));
    return this.settings.read();
  }

  @Patch()
  async write(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    const actor = await this.auth.verifyAdministrator(listingSessionCookie(request));
    return this.settings.write(actor.email, body);
  }
}
