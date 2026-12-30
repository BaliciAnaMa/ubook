import { PlatformSettings, PlatformSettingsController } from "./platform-settings.js";
import "reflect-metadata";
import { Catch, HttpException, Module, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NextFunction, Request, Response } from "express";
import { Auth } from "./auth.js";
import { CONFIG, loadConfig } from "./config.js";
import { ApiController } from "./controller.js";
import { AdminUsers, AdminUsersController } from "./admin-users.js";
import { Database } from "./database.js";
import { Retention } from "./retention.js";
import { AcademicController, AcademicService } from "./academic.js";
import { AdminListingsController, ListingsController } from "./listings-controller.js";
import { Listings } from "./listings.js";
import { ImageWriteGuard, ListingImagesController, ListingImageStorage } from "./listing-images.js";
import { Reservations, ReservationsController } from "./reservations.js";
import { Messages, MessagesController } from "./messages.js";
import { Reports, ReportsController } from "./reports.js";
import { Ratings, RatingsController } from "./ratings.js";
import { Exchanges, ExchangesController } from "./exchanges.js";
import { InvalidInput } from "./security.js";
import { WishlistController, WishlistMatcher, WishlistService } from "./wishlist.js";

@Module({
  controllers: [ApiController, AcademicController, ListingsController, AdminListingsController, AdminUsersController, ListingImagesController, WishlistController, ReservationsController, MessagesController, ReportsController, RatingsController, ExchangesController, PlatformSettingsController],
  providers: [Auth, Database, Retention, AcademicService, AdminUsers, Listings, ImageWriteGuard, ListingImageStorage, WishlistService, WishlistMatcher, Reservations, Messages, Reports, Ratings, Exchanges, PlatformSettings, { provide: CONFIG, useFactory: loadConfig }],
})
class AppModule {}

@Catch()
class PublicErrors implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    let status = 500;
    let message = "A apărut o eroare internă. Încearcă din nou mai târziu.";
    if (error instanceof HttpException) {
      status = error.getStatus();
      if (error instanceof InvalidInput || [401, 403, 409, 429, 503, 507].includes(status)) {
        message = error.message;
      } else if (status === 400) {
        message = "Cererea conține date nevalide.";
      } else if (status === 404) {
        message = "Resursa nu a fost găsită.";
      } else if (status === 413) {
        message = "Cererea este prea mare.";
      }
    } else {
      console.error("API-ul UBook nu a putut procesa o cerere.");
    }
    response.status(status).json({ message });
  }
}

async function start() {
  const config = loadConfig();
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const express = app.getHttpAdapter().getInstance();
  express.disable("x-powered-by");
  if (config.trustProxy) express.set("trust proxy", 1);
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  app.useGlobalFilters(new PublicErrors());
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  await app.listen(config.port, config.bindHost);
  console.info("API-ul UBook este pornit.");
}

start().catch(() => {
  console.error("API-ul UBook nu a pornit. Verifică variabilele de mediu și portul disponibil.");
  process.exitCode = 1;
});
