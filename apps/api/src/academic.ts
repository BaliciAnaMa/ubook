import { setTimeout as delay } from "node:timers/promises";
import { Body, ConflictException, Controller, ForbiddenException, Get, Inject, Injectable, NotFoundException, Param, Patch, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { academicFilters, parseAcademicImport, type AcademicInput } from "./academic-input.js";
import { Auth } from "./auth.js";
import { CONFIG, type AppConfig } from "./config.js";
import { Database } from "./database.js";
import { exchangeHold } from "./exchange-cycles.js";
import { holdingReservations } from "./reservation-rules.js";
import { listingInclude, listingView } from "./listings.js";
import type { Prisma } from "./generated/prisma/client.js";
import { InvalidInput, verifyCsrf } from "./security.js";

const pageSize = 20;
const context = {
  discipline: true,
  plan: { include: { program: { include: { faculty: true } } } },
} as const satisfies Prisma.CurriculumEntryInclude;
type Entry = Prisma.CurriculumEntryGetPayload<{ include: typeof context }>;

function projection(row: Entry) {
  return {
    id: row.id, name: row.discipline.name, code: row.code, active: row.active,
    program: row.plan.program.name, programCode: row.plan.program.code,
    faculty: row.plan.program.faculty.name, studyForm: row.plan.program.studyForm,
    cohort: row.plan.cohort, academicYear: row.plan.academicYear, version: row.plan.version,
    year: row.year, semester: row.semester, credits: row.credits, source: row.source,
    consultedAt: row.consultedAt.toISOString().slice(0, 10),
  };
}

class ImportConflict extends Error {}
class ImportPreview extends Error {
  constructor(readonly result: { created: number; unchanged: number; conflicts: string[]; preview: boolean }) { super(); }
}

async function applyEntry(tx: Prisma.TransactionClient, row: AcademicInput) {
  const faculty = await tx.academicFaculty.upsert({ where: { name: row.faculty }, update: {}, create: { name: row.faculty } });
  const programKey = { facultyId: faculty.id, code: row.programCode, studyForm: row.studyForm };
  const program = await tx.academicProgram.upsert({
    where: { facultyId_code_studyForm: programKey }, update: {},
    create: { ...programKey, name: row.program, duration: row.duration },
  });
  if (program.name !== row.program || program.duration !== row.duration) {
    throw new ImportConflict("Programul are altă denumire sau durată.");
  }
  const planKey = { programId: program.id, cohort: row.cohort, academicYear: row.academicYear, version: row.version };
  const plan = await tx.curriculumPlan.upsert({
    where: { programId_cohort_academicYear_version: planKey }, update: {}, create: planKey,
  });
  const discipline = await tx.discipline.upsert({
    where: { key: row.disciplineKey }, update: {}, create: { key: row.disciplineKey, name: row.name },
  });
  if (discipline.name !== row.name) throw new ImportConflict("Identificatorul disciplinei corespunde altei denumiri.");

  const entryKey = { planId: plan.id, code: row.code, year: row.year, semester: row.semester };
  const found = await tx.curriculumEntry.findUnique({
    where: { planId_code_year_semester: entryKey }, include: { bibliography: { select: { fingerprint: true } } },
  });
  if (found) {
    if (found.disciplineId !== discipline.id || found.credits !== row.credits || found.source !== row.source ||
        found.bibliography.length !== row.bibliography.length ||
        row.bibliography.some(b => !found.bibliography.some(old => old.fingerprint === b.fingerprint))) {
      throw new ImportConflict("Poziția există cu alte date. Folosește o versiune distinctă pentru corecturi.");
    }
    return false;
  }
  await tx.curriculumEntry.create({ data: {
    ...entryKey, disciplineId: discipline.id, credits: row.credits, source: row.source,
    consultedAt: row.consultedAt, bibliography: { create: row.bibliography },
  } });
  return true;
}

export async function importCurriculum(db: Database["client"], body: unknown, actor?: { email: string }) {
  const { entries, preview } = parseAcademicImport(body);
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(async tx => {
        const result = { created: 0, unchanged: 0, conflicts: [] as string[], preview };
        for (const row of entries) {
          try {
            if (await applyEntry(tx, row)) result.created++;
            else result.unchanged++;
          } catch (error) {
            if (!(error instanceof ImportConflict)) throw error;
            result.conflicts.push(`${row.programCode} / ${row.code}: ${error.message}`);
            if (!preview) throw new ConflictException({
              message: "Importul conține conflicte. Rulează previzualizarea.",
              conflicts: result.conflicts,
            });
          }
        }
        if (preview) throw new ImportPreview(result);
        if (actor && result.created) {
          const account = await tx.account.findUniqueOrThrow({ where: { email: actor.email }, select: { id: true } });
          await tx.administrativeAction.create({ data: {
            accountId: account.id, actor: account.id, action: "IMPORT_PROGRAMA",
            reason: `${result.created} poziții academice importate din surse ULBS.`,
          } });
        }
        return result;
      }, { isolationLevel: "Serializable", timeout: 30_000 });
    } catch (error) {
      if (error instanceof ImportPreview) return error.result;
      const code = (error as { code?: string } | null)?.code;
      if (attempt < 5 && (code === "P2034" || code === "P2002")) {
        await delay(30 * (attempt + 1) + Math.floor(Math.random() * 40));
        continue;
      }
      if (code === "P2034" || code === "P2002") throw new ConflictException("Alt import este în curs. Încearcă din nou.");
      throw error;
    }
  }
}

@Injectable()
export class AcademicService {
  constructor(@Inject(Database) private readonly database: Database) {}

  import(body: unknown, actor: { email: string }) {
    return importCurriculum(this.database.client, body, actor);
  }

  async list(query: Record<string, unknown>, admin = false) {
    const { q, year, semester, program, programId, faculty, page } = academicFilters(query);
    const base: Prisma.CurriculumEntryWhereInput = admin ? {} : { active: true };
    const scope: Prisma.CurriculumEntryWhereInput = {
      ...base, year,
      ...(program || programId || faculty ? { plan: {
        programId,
        program: { code: program, ...(faculty ? { faculty: { name: faculty } } : {}) },
      } } : {}),
    };
    const where: Prisma.CurriculumEntryWhereInput = {
      ...scope, semester,
      ...(q ? { OR: [{ code: { contains: q } }, { discipline: { name: { contains: q } } }] } : {}),
    };
    const db = this.database.client;
    const [items, total, programs, faculties, semesters] = await db.$transaction([
      db.curriculumEntry.findMany({
        where, include: context, orderBy: [{ discipline: { name: "asc" } }, { id: "asc" }],
        skip: (page - 1) * pageSize, take: pageSize,
      }),
      db.curriculumEntry.count({ where }),
      db.academicProgram.findMany({
        where: { plans: { some: { entries: { some: base } } } },
        select: { id: true, code: true, name: true, studyForm: true, duration: true, faculty: { select: { name: true } } },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      }),
      db.academicFaculty.findMany({ where: { programs: { some: { plans: { some: { entries: { some: base } } } } } }, select: { name: true }, orderBy: { name: "asc" } }),
      db.curriculumEntry.groupBy({ by: ["semester"], where: scope, orderBy: { semester: "asc" } }),
    ]);
    const academicPrograms = programs.map(({ faculty, ...row }) => ({ ...row, faculty: faculty.name }));
    const programNames = new Map(programs.map(({ code, name }) => [code, { code, name }]));
    return {
      items: items.map(projection), total, page, pages: Math.ceil(total / pageSize),
      programs: [...programNames.values()], academicPrograms, faculties: faculties.map(row => row.name),
      availableSemesters: semesters.map(row => row.semester),
    };
  }

  async detail(id: string) {
    const db = this.database.client;
    const entry = await db.curriculumEntry.findFirst({
      where: { id, active: true },
      include: { ...context, bibliography: { orderBy: [{ title: "asc" }, { id: "asc" }] } },
    });
    if (!entry) throw new NotFoundException("Disciplina nu este disponibilă.");
    const where = { entryId: entry.id, status: "ACTIVE" as const };
    const [materials, price, materialsTotal] = await db.$transaction([
      db.listing.findMany({
        where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20,
        include: listingInclude,
      }),
      db.listing.aggregate({ where: { ...where, kind: "SALE", priceCents: { not: null }, reservations: { none: holdingReservations(new Date()) }, exchangeLegs: { none: exchangeHold(new Date()) } }, _avg: { priceCents: true }, _count: true }),
      db.listing.count({ where }),
    ]);
    return {
      ...projection(entry), bibliography: entry.bibliography.map(({ id: refId, title, author, edition, publicationYear, publisher, source, category }) =>
        ({ id: refId, title, author, edition, publicationYear, publisher, source, category })),
      materials: materials.map(listingView), materialsTotal, averagePriceCents: price._avg.priceCents === null ? null : Math.round(price._avg.priceCents),
      pricedMaterials: price._count,
    };
  }

  async setActive(id: string, input: unknown, actor: { email: string }) {
    const { active, reason } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
    if (typeof active !== "boolean" || typeof reason !== "string" || !reason.trim() || reason.trim().length > 255) {
      throw new InvalidInput("Starea disciplinei și motivul modificării sunt obligatorii.");
    }
    return this.database.client.$transaction(async tx => {
      const row = await tx.curriculumEntry.findUnique({ where: { id }, include: context });
      if (!row) throw new NotFoundException("Disciplina nu a fost găsită.");
      const changed = await tx.curriculumEntry.updateMany({ where: { id, active: !active }, data: { active } });
      if (!changed.count) return projection(row);
      const account = await tx.account.findUniqueOrThrow({ where: { email: actor.email }, select: { id: true } });
      await tx.administrativeAction.create({ data: {
        accountId: account.id, actor: account.id, action: active ? "ACTIVARE_DISCIPLINA" : "DEZACTIVARE_DISCIPLINA",
        reason: reason.trim(),
      } });
      return projection({ ...row, active });
    });
  }
}

function cookie(request: Request, key: string) {
  return request.headers.cookie?.split(";").map(value => value.trim())
    .find(value => value.startsWith(`${key}=`))?.slice(key.length + 1);
}

@Controller()
export class AcademicController {
  constructor(
    @Inject(AcademicService) private readonly academic: AcademicService,
    @Inject(Auth) private readonly auth: Auth,
    @Inject(CONFIG) private readonly config: AppConfig,
  ) {}

  private requireCsrf(request: Request) {
    if (request.headers.origin !== this.config.appOrigin ||
        !verifyCsrf(cookie(request, "ubook_csrf"), request.get("X-CSRF-Token"), this.config.sessionSecret)) {
      throw new ForbiddenException("Cererea a expirat sau nu provine din UBook.");
    }
  }

  @Get("disciplines")
  async list(@Req() request: Request, @Query() query: Record<string, unknown>) {
    await this.auth.session(cookie(request, "ubook_session"));
    return this.academic.list(query);
  }

  @Get("disciplines/:id")
  async detail(@Req() request: Request, @Param("id") id: string) {
    await this.auth.session(cookie(request, "ubook_session"));
    return this.academic.detail(id);
  }

  @Get("admin/disciplines")
  async adminList(@Req() request: Request, @Query() query: Record<string, unknown>) {
    await this.auth.verifyAdministrator(cookie(request, "ubook_session"));
    return this.academic.list(query, true);
  }

  @Post("admin/disciplines/import")
  async import(@Req() request: Request, @Body() body: unknown) {
    const actor = await this.auth.verifyAdministrator(cookie(request, "ubook_session"));
    this.requireCsrf(request);
    return this.academic.import(body, actor);
  }

  @Patch("admin/disciplines/:id")
  async status(@Req() request: Request, @Param("id") id: string, @Body() body: unknown) {
    const actor = await this.auth.verifyAdministrator(cookie(request, "ubook_session"));
    this.requireCsrf(request);
    return this.academic.setActive(id, body, actor);
  }
}
