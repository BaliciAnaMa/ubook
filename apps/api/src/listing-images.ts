import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, readdir, rename, statfs, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { CanActivate, Controller, Delete, ExecutionContext, ForbiddenException, Get, HttpCode, HttpException, Inject, Injectable, NotFoundException, Param, Post, Req, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Request } from "express";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import { maxImageBytes, maxImagesPerListing, processListingImage } from "./image-processing.js";
import { listingCsrf, listingSessionCookie } from "./listings-controller.js";
import { InvalidInput } from "./security.js";

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const hour = 3_600_000;
const diskReserve = 1024 * 1024 * 1024;
const defaultQuota = diskReserve;

@Injectable()
export class ImageWriteGuard implements CanActivate {
  constructor(@Inject(Auth) private readonly auth: Auth, @Inject(CONFIG) private readonly config: AppConfig) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    listingCsrf(request, this.config);
    await this.auth.session(listingSessionCookie(request));
    return true;
  }
}

@Injectable()
export class ListingImageStorage {
  private readonly directory = resolve(process.env.LISTING_IMAGE_DIR || ".ubook-media");
  private readonly quota = Number(process.env.LISTING_IMAGE_QUOTA_BYTES ?? defaultQuota);
  private processing = 0;

  constructor(@Inject(Database) private readonly database: Database) {}

  private file(key: string) {
    if (!key.endsWith(".webp") || !uuid.test(key.slice(0, -5))) throw new NotFoundException("Imaginea nu este disponibilă.");
    return join(this.directory, key);
  }

  private async lock(tx: Pick<Database["client"], "$queryRaw">) {
    await tx.$queryRaw`SELECT id FROM ImageStorageLock WHERE id = 1 FOR UPDATE`;
  }

  async add(id: string, email: string, input: Buffer) {
    if (!uuid.test(id)) throw new NotFoundException("Anunțul nu există.");
    if (!Number.isSafeInteger(this.quota) || this.quota < 1 || this.quota > defaultQuota) {
      throw new HttpException("Stocarea imaginilor nu este disponibilă.", 503);
    }
    const db = this.database.client;
    const own = await db.listing.findFirst({ where: { id, owner: { email }, status: "ACTIVE" }, select: { id: true } });
    if (!own) throw new NotFoundException("Anunțul nu este disponibil pentru editare.");
    if (this.processing >= 2) throw new HttpException("Sunt procesate prea multe imagini. Încearcă din nou.", 429);
    this.processing += 1;
    const processed = await processListingImage(input).finally(() => { this.processing -= 1; });
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const key = randomUUID() + ".webp";
    const final = this.file(key);
    const temp = final + ".tmp";
    try {
      return await db.$transaction(async tx => {
        await this.lock(tx);
        await tx.$queryRaw`SELECT id FROM Listing WHERE id = ${id} FOR UPDATE`;
        const listing = await tx.listing.findFirst({ where: { id, owner: { email }, status: "ACTIVE" }, select: { id: true } });
        if (!listing) throw new NotFoundException("Anunțul nu este disponibil pentru editare.");
        if (await tx.listingImage.count({ where: { listingId: id } }) >= maxImagesPerListing) {
          throw new InvalidInput("Poți adăuga cel mult cinci imagini la un anunț.");
        }
        let used = 0;
        // Cota include fișierele rămase după o întrerupere. Curățarea ține același lock.
        for (const name of await readdir(this.directory)) {
          const base = name.endsWith(".tmp") ? name.slice(0, -4) : name;
          if (!base.endsWith(".webp") || !uuid.test(base.slice(0, -5))) continue;
          const path = join(this.directory, name);
          const file = await lstat(path).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== "ENOENT") throw error;
          });
          if (!file?.isFile()) continue;
          if (file.mtimeMs <= Date.now() - hour &&
              (name.endsWith(".tmp") || !(await tx.listingImage.findUnique({ where: { key: name }, select: { id: true } })))) {
            await unlink(path);
          } else {
            used += file.size;
          }
        }
        const disk = await statfs(this.directory);
        if (used + processed.data.length > this.quota || disk.bavail * disk.bsize - processed.data.length < diskReserve) {
          throw new HttpException("Spațiul pentru imagini este momentan ocupat.", 507);
        }
        await writeFile(temp, processed.data, { flag: "wx", mode: 0o600 });
        await rename(temp, final);
        const row = await tx.listingImage.create({
          data: { listingId: id, key, bytes: processed.data.length, width: processed.width, height: processed.height },
        });
        return { id: row.id, url: "/api/images/" + row.id, width: row.width, height: row.height };
      }, { timeout: 15_000 });
    } finally {
      // Un fișier final fără referință este curățat ulterior, după verificarea MySQL.
      await unlink(temp).catch(() => {});
    }
  }

  async remove(listingId: string, id: string, email: string) {
    if (!uuid.test(id) || !uuid.test(listingId)) throw new NotFoundException("Imaginea nu există.");
    const db = this.database.client;
    const key = await db.$transaction(async tx => {
      await this.lock(tx);
      await tx.$queryRaw`SELECT id FROM Listing WHERE id = ${listingId} FOR UPDATE`;
      const image = await tx.listingImage.findFirst({
        where: { id, listingId, listing: { owner: { email }, status: "ACTIVE" } }, select: { key: true },
      });
      if (!image) throw new NotFoundException("Imaginea nu este disponibilă pentru editare.");
      await tx.listingImage.delete({ where: { id } });
      return image.key;
    });
    await unlink(this.file(key)).catch(() => {});
  }

  async get(id: string, email: string, administrator: boolean) {
    if (!uuid.test(id)) throw new NotFoundException("Imaginea nu există.");
    const image = await this.database.client.listingImage.findFirst({
      where: { id, ...(administrator ? {} : { OR: [{ listing: { status: "ACTIVE" } }, { listing: { owner: { email } } }] }) },
      select: { key: true, bytes: true },
    });
    if (!image) throw new NotFoundException("Imaginea nu este disponibilă.");
    const file = await open(this.file(image.key), constants.O_RDONLY | constants.O_NOFOLLOW)
      .catch(() => { throw new NotFoundException("Imaginea nu este disponibilă."); });
    return new StreamableFile(file.createReadStream(), { type: "image/webp", length: image.bytes });
  }
}

@Controller()
export class ListingImagesController {
  constructor(@Inject(Auth) private readonly auth: Auth, @Inject(ListingImageStorage) private readonly images: ListingImageStorage) {}

  @Post("listings/:id/images")
  @UseGuards(ImageWriteGuard)
  @UseInterceptors(FileInterceptor("image", { limits: { fileSize: maxImageBytes, files: 1, fields: 0, parts: 2 } }))
  async add(@Req() request: Request, @Param("id") id: string, @UploadedFile() file?: { buffer: Buffer }) {
    const session = await this.auth.session(listingSessionCookie(request));
    if (session.role !== "STUDENT") throw new ForbiddenException("Doar studenții pot încărca imagini la anunțurile proprii.");
    if (!file) throw new InvalidInput("Alege o imagine.");
    return this.images.add(id, session.email, file.buffer);
  }

  @Delete("listings/:listingId/images/:id")
  @UseGuards(ImageWriteGuard)
  @HttpCode(204)
  async remove(@Req() request: Request, @Param("listingId") listingId: string, @Param("id") id: string) {
    const session = await this.auth.session(listingSessionCookie(request));
    if (session.role !== "STUDENT") throw new ForbiddenException("Doar studenții își pot modifica imaginile.");
    await this.images.remove(listingId, id, session.email);
  }

  @Get("images/:id")
  async get(@Req() request: Request, @Param("id") id: string) {
    const session = await this.auth.session(listingSessionCookie(request));
    return this.images.get(id, session.email, session.role === "ADMINISTRATOR");
  }
}
