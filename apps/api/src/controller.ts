import { Body, Controller, ForbiddenException, Get, HttpCode, Inject, Post, Req, Res, ServiceUnavailableException } from "@nestjs/common";
import type { Request, Response } from "express";
import { Auth, sessionDuration, setupDuration } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import { InvalidInput, createCsrf, csrfDuration, verifyCsrf } from "./security.js";

const sessionCookie = "ubook_session";
const csrfCookie = "ubook_csrf";
const setupCookie = "ubook_setup";
const queued = { message: "Dacă adresa poate fi confirmată, vei primi un mesaj cu instrucțiuni." };
const auditSelect = { id: true, action: true, createdAt: true } as const;
const auditDetails = { ...auditSelect, accountId: true, listingId: true, reportId: true, actor: true, reason: true } as const;
const auditOrder = [{ createdAt: "desc" }, { id: "desc" }] as const;
const auditPageSize = 10;

function auditEntry(entry: { id: string; action: string; createdAt: Date }) {
  return { id: entry.id, actiune: entry.action, data: entry.createdAt.toISOString() };
}

function auditDetail(entry: Parameters<typeof auditEntry>[0] & {
  accountId: string; listingId: string | null; reportId: string | null; actor: string; reason: string;
}) {
  const actorId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(entry.actor) ? entry.actor : null;
  const entitate = entry.reportId ? { tip: "RAPORTARE", id: entry.reportId }
    : entry.listingId ? { tip: "ANUNT", id: entry.listingId }
      : entry.action === "ACTUALIZARE_CONFIGURARI" ? { tip: "CONFIGURARI", id: null }
        : ["IMPORT_PROGRAMA", "ACTIVARE_DISCIPLINA", "DEZACTIVARE_DISCIPLINA"].includes(entry.action)
          ? { tip: "CATALOG", id: null } : { tip: "CONT", id: entry.accountId };
  return { ...auditEntry(entry), actor: { id: actorId }, entitate, motiv: entry.reason };
}

function cookie(request: Request, name: string) {
  return request.headers.cookie?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${name}=`))?.slice(name.length + 1);
}

function fields(body: unknown, names: string[]): Record<string, string> {
  const values = body as Record<string, unknown> | null;
  if (!values || typeof values !== "object" || Array.isArray(values) ||
      Object.keys(values).length !== names.length || names.some(name =>
        !Object.hasOwn(values, name) || typeof values[name] !== "string" || values[name].length > 512)) {
    throw new InvalidInput("Datele trimise sunt incomplete sau au un format nevalid.");
  }
  return values as Record<string, string>;
}

@Controller()
export class ApiController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Database) private readonly database: Database,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  private get cookieOptions() {
    return { httpOnly: true, secure: this.config.secureCookies, sameSite: "lax", path: "/api" } as const;
  }

  private get setupCookieOptions() {
    return { ...this.cookieOptions, path: "/api/auth" } as const;
  }

  private requireCsrf(request: Request) {
    if (request.headers.origin !== this.config.appOrigin ||
        !verifyCsrf(cookie(request, csrfCookie), request.get("X-CSRF-Token"), this.config.sessionSecret)) {
      throw new ForbiddenException("Cererea a expirat sau nu provine din UBook. Reîncarcă pagina și încearcă din nou.");
    }
  }

  @Get("auth/csrf")
  csrf(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const currentCookie = cookie(request, csrfCookie);
    const currentToken = currentCookie?.split(".")[0];
    if (verifyCsrf(currentCookie, currentToken, this.config.sessionSecret)) return { token: currentToken };
    const csrf = createCsrf(this.config.sessionSecret);
    response.cookie(csrfCookie, csrf.cookie, { ...this.cookieOptions, maxAge: csrfDuration });
    return { token: csrf.token };
  }

  @Post("auth/register")
  @HttpCode(202)
  async register(@Req() request: Request, @Body() body: unknown) {
    this.requireCsrf(request);
    const { email } = fields(body, ["email"]);
    await this.auth.register(email, request.ip ?? "necunoscut");
    return queued;
  }

  @Post("auth/resend")
  @HttpCode(202)
  async resend(@Req() request: Request, @Body() body: unknown) {
    this.requireCsrf(request);
    const { email } = fields(body, ["email"]);
    await this.auth.resend(email);
    return queued;
  }

  @Post("auth/confirm")
  @HttpCode(200)
  async confirm(@Req() request: Request, @Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    this.requireCsrf(request);
    const { token } = fields(body, ["token"]);
    const setup = await this.auth.confirm(token);
    response.cookie(setupCookie, setup, { ...this.setupCookieOptions, maxAge: setupDuration });
    return { message: "Adresa instituțională a fost confirmată." };
  }

  @Post("auth/set-password")
  @HttpCode(200)
  async setPassword(@Req() request: Request, @Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    this.requireCsrf(request);
    const { password } = fields(body, ["password"]);
    await this.auth.setPassword(cookie(request, setupCookie), password);
    response.clearCookie(setupCookie, this.setupCookieOptions);
    return { message: "Contul tău a fost creat. Acum te poți autentifica." };
  }

  @Post("auth/login")
  @HttpCode(200)
  async login(@Req() request: Request, @Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    this.requireCsrf(request);
    const { email, password } = fields(body, ["email", "password"]);
    const { user, token } = await this.auth.login(email, password, request.ip ?? "necunoscut", cookie(request, sessionCookie));
    response.cookie(sessionCookie, token, { ...this.cookieOptions, maxAge: sessionDuration });
    return user;
  }

  @Get("auth/session")
  session(@Req() request: Request) {
    return this.auth.session(cookie(request, sessionCookie));
  }

  @Post("auth/logout")
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    this.requireCsrf(request);
    await this.auth.logout(cookie(request, sessionCookie));
    response.clearCookie(sessionCookie, this.cookieOptions);
  }

  @Get("admin/access")
  admin(@Req() request: Request) {
    return this.auth.verifyAdministrator(cookie(request, sessionCookie));
  }

  @Get("admin/dashboard")
  async adminDashboard(@Req() request: Request) {
    await this.auth.verifyAdministrator(cookie(request, sessionCookie));
    const db = this.database.client;
    const [utilizatori, activitate] = await Promise.all([
      db.account.count(),
      db.administrativeAction.findMany({ orderBy: [...auditOrder], take: 5, select: auditSelect }),
    ]);
    return { utilizatori, activitate: activitate.map(auditEntry) };
  }

  @Get("admin/catalog-stats")
  async catalogStats(@Req() request: Request) {
    await this.auth.verifyAdministrator(cookie(request, sessionCookie));
    const db = this.database.client;
    const [activeListings, disciplines, pendingReports] = await Promise.all([
      db.listing.count({ where: { status: "ACTIVE" } }),
      db.discipline.count({ where: { entries: { some: { active: true } } } }),
      db.report.count({ where: { status: "OPEN" } }),
    ]);
    return { activeListings, disciplines, pendingReports };
  }

  @Get("admin/jurnal")
  async adminAudit(@Req() request: Request) {
    await this.auth.verifyAdministrator(cookie(request, sessionCookie));
    const { page = "1", action } = request.query;
    if (typeof page !== "string" || !/^[1-9][0-9]{0,5}$/.test(page) ||
        (action !== undefined && (typeof action !== "string" || !/^[A-Z_]{1,50}$/.test(action)))) {
      throw new InvalidInput("Filtrul sau pagina jurnalului nu sunt valide.");
    }
    const pagina = Number(page);
    const where = action === undefined ? {} : { action };
    const db = this.database.client;
    const [total, intrari] = await db.$transaction([
      db.administrativeAction.count({ where }),
      db.administrativeAction.findMany({
        where, orderBy: [...auditOrder], skip: (pagina - 1) * auditPageSize, take: auditPageSize, select: auditDetails,
      }),
    ]);
    return { intrari: intrari.map(auditDetail), total, pagina, pagini: Math.ceil(total / auditPageSize) };
  }

  @Get("health")
  async health() {
    try {
      await this.database.client.$queryRaw`SELECT 1`;
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException("Baza de date nu este disponibilă.");
    }
  }
}
