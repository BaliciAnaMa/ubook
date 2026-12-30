import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Inject, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Listings } from "./listings.js";
import { verifyCsrf } from "./security.js";

function requestCookie(request: Request, name: string) {
  return request.headers.cookie?.split(";").map(value => value.trim())
    .find(value => value.startsWith(name + "="))?.slice(name.length + 1);
}

export function listingSessionCookie(request: Request) {
  return requestCookie(request, "ubook_session");
}

export function listingCsrf(request: Request, config: AppConfig) {
  if (request.headers.origin !== config.appOrigin ||
      !verifyCsrf(requestCookie(request, "ubook_csrf"), request.get("X-CSRF-Token"), config.sessionSecret)) {
    throw new ForbiddenException("Cererea a expirat sau nu provine din UBook. Reîncarcă pagina și încearcă din nou.");
  }
}

@Controller("listings")
export class ListingsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Listings) private readonly listings: Listings,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async catalog(@Req() request: Request, @Query() query: Record<string, unknown>) {
    return this.listings.list(query, "catalog", await this.auth.session(listingSessionCookie(request)));
  }

  @Get("mine")
  async mine(@Req() request: Request, @Query() query: Record<string, unknown>) {
    return this.listings.list(query, "mine", await this.auth.session(listingSessionCookie(request)));
  }

  @Get(":id")
  async detail(@Req() request: Request, @Param("id") id: string) {
    return this.listings.detail(id, await this.auth.session(listingSessionCookie(request)));
  }

  @Post()
  async create(@Req() request: Request, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.listings.create(body, await this.auth.session(listingSessionCookie(request)));
  }

  @Patch(":id")
  async edit(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.listings.edit(id, body, await this.auth.session(listingSessionCookie(request)));
  }

  @Delete(":id")
  @HttpCode(204)
  async withdraw(@Req() request: Request, @Param("id") id: string) {
    listingCsrf(request, this.config);
    await this.listings.withdraw(id, await this.auth.session(listingSessionCookie(request)));
  }
}

@Controller("admin/listings")
export class AdminListingsController {
  constructor(
    @Inject(Auth) private readonly auth: Auth,
    @Inject(Listings) private readonly listings: Listings,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  @Get()
  async list(@Req() request: Request, @Query() query: Record<string, unknown>) {
    return this.listings.list(query, "admin", await this.auth.verifyAdministrator(listingSessionCookie(request)));
  }

  @Patch(":id")
  async moderate(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    listingCsrf(request, this.config);
    return this.listings.moderate(id, body, await this.auth.verifyAdministrator(listingSessionCookie(request)));
  }
}
