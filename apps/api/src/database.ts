import { Inject, Injectable, type BeforeApplicationShutdown } from "@nestjs/common";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "./generated/prisma/client.js";
import { CONFIG, type AppConfig } from "./config.js";

export function createPrisma(url: URL) {
  const adapter = new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectionLimit: 5,
  });
  return new PrismaClient({ adapter });
}

@Injectable()
export class Database implements BeforeApplicationShutdown {
  readonly client: PrismaClient;

  constructor(@Inject(CONFIG) config: AppConfig) {
    this.client = createPrisma(config.databaseUrl);
  }

  beforeApplicationShutdown() {
    return this.client.$disconnect();
  }
}
