import { Inject, Injectable, type OnApplicationBootstrap, type OnModuleDestroy } from "@nestjs/common";
import { Database } from "./database.js";
import type { PrismaClient } from "./generated/prisma/client.js";

const minute = 60_000;
const hour = 60 * minute;

export async function cleanupExpired(db: PrismaClient, now = new Date()) {
  await db.pendingRegistration.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.verificationToken.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.session.deleteMany({
    where: { OR: [{ expiresAt: { lte: now } }, { lastActivityAt: { lte: new Date(now.getTime() - 30 * minute) } }] },
  });
  await db.verificationMailReservation.deleteMany({ where: { createdAt: { lte: new Date(now.getTime() - 24 * hour) } } });
  // Contoarele folosesc ferestre de cel mult o oră, indiferent de acțiunea asociată.
  await db.authAttempt.deleteMany({ where: { windowStart: { lte: new Date(now.getTime() - hour) } } });
}

@Injectable()
export class Retention implements OnApplicationBootstrap, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;

  constructor(@Inject(Database) private readonly database: Database) {}

  onApplicationBootstrap() {
    if (process.env.NODE_ENV !== "production") return;
    const run = () => {
      if (this.running) return;
      this.running = cleanupExpired(this.database.client)
        .catch(() => console.error("Curățarea datelor expirate UBook a eșuat."))
        .finally(() => { this.running = undefined; });
    };
    run();
    this.timer = setInterval(run, hour);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.running;
  }
}
