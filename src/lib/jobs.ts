import { and, desc, eq, inArray, isNull, like, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { customers, db, inspectionItems, jobs, parts, photos, readings, reportLinks, reports, users, vehicles } from "@/db";
import { LANGS } from "@/i18n";
import * as C from "./catalog";
import { audit } from "./audit";
import { AppError, notFound } from "./errors";
import { addMonths, dayStamp, normalisePhone, normalisePlate, startOfToday } from "./format";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];
export type Status = (typeof jobs.$inferSelect)["status"];
export const STATUS_ORDER: Status[] = ["intake", "diagnosis", "repair", "recheck", "done"];

/* ---------- Input rules ---------- */
const text = (max = 2000) => z.string().trim().max(max);
const num = (min: number, max: number) => z.number().min(min).max(max).nullable();
const int = (min: number, max: number) => z.number().int().min(min).max(max).nullable();
const oneOf = (list: { code: string }[]) => z.string().refine((v) => v === "" || list.some((x) => x.code === v));
const manyOf = (list: { code: string }[]) => z.array(z.string().refine((v) => list.some((x) => x.code === v))).max(30);

const vehicleFields = z.object({
  make: text(40).min(1), model: text(60).min(1), year: int(1950, new Date().getFullYear() + 2), vin: text(30).transform((v) => v.toUpperCase()),
  powertrain: z.enum(["petrol", "diesel", "hybrid", "ev"]), refrigerant: text(20),
});
const ownerFields = z.object({ name: text(80).min(1), phone: text(30).transform(normalisePhone), lang: z.enum(LANGS) });
const readingFields = z.object({
  ambientC: num(-20, 80), ventC: num(-20, 80), lowPsi: num(-30, 1000), highPsi: num(-30, 3000), rpm: int(0, 9000),
  airMode: oneOf(C.AIR_MODES), fanSpeed: oneOf(C.FAN_SPEEDS),
}).partial();

export const newJobInput = z.object({
  plate: text(20).transform(normalisePlate).pipe(z.string().min(2).max(12)),
  mileage: int(0, 3_000_000).default(null),
  vehicle: vehicleFields.optional(),
  owner: ownerFields.optional(), // omitted: same owner as last time
});

export const patchInput = z.object({
  job: z.object({
    mileage: int(0, 3_000_000), symptoms: manyOf(C.SYMPTOMS), symptomNote: text(), conditionNote: text(),
    faults: manyOf(C.FAULTS), diagnosis: text(), recommendation: text(), outcome: z.enum(["repaired", "inspection_only"]),
    works: manyOf(C.WORKS), workNote: text(), refrigerantType: text(20), recoveredG: int(0, 20000), chargedG: int(0, 20000),
    oilType: text(40), oilAddedMl: int(0, 5000), conclusion: text(300), careAdvice: text(),
    nextCheckDate: z.union([z.literal(""), z.iso.date()]), technicianId: z.uuid(),
    status: z.enum(["intake", "diagnosis", "repair", "recheck"]),
  }).partial().optional(),
  photoExceptions: z.partialRecord(z.enum(C.REQUIRED_SLOTS), text(200)).optional(),
  vehicle: vehicleFields.partial().optional(),
  owner: ownerFields.partial().optional(),
  readings: z.object({ before: readingFields, after: readingFields }).partial().optional(),
  inspection: z.partialRecord(z.enum(C.codes(C.COMPONENTS) as [string, ...string[]]), z.object({
    status: z.enum(["ok", "attention", "action", "unchecked"]), note: text(500),
  }).partial()).optional(),
  parts: z.record(z.uuid(), z.object({
    name: text(80), brand: text(60), partNo: text(60), grade: oneOf(C.GRADES), qty: z.number().int().min(1).max(99),
    warrantyMonths: int(0, 120),
  }).partial().nullable()).optional(),
});
export type NewJob = z.input<typeof newJobInput>;
export type JobPatch = z.input<typeof patchInput>;

/* ---------- Create ---------- */
function findOrCreateCustomer(tx: Tx, o: z.output<typeof ownerFields>) {
  // Name and phone must both match: families and companies share phone numbers.
  const same = o.phone && tx.select().from(customers).where(and(eq(customers.phone, o.phone), sql`lower(${customers.name}) = lower(${o.name})`)).get();
  if (same) {
    tx.update(customers).set({ lang: o.lang }).where(eq(customers.id, same.id)).run();
    return same.id;
  }
  return tx.insert(customers).values(o).returning().get().id;
}

export function lookupPlate(input: string) {
  const plate = normalisePlate(input);
  const v = db().select().from(vehicles).where(eq(vehicles.plate, plate)).get();
  if (!v) return { plate, vehicle: null };
  const visits = db().select().from(jobs).where(and(eq(jobs.vehicleId, v.id), isNull(jobs.deletedAt))).orderBy(desc(jobs.createdAt)).all();
  const owner = db().select().from(customers).where(eq(customers.id, v.customerId)).get()!;
  const open = visits.find((j) => j.status !== "done");
  return {
    plate, vehicle: v, owner,
    visits: visits.filter((j) => j.status === "done").length,
    last: visits[0] ? { at: visits[0].createdAt, mileage: visits[0].mileage, faults: visits[0].faults } : null,
    openJobId: open?.id ?? null,
  };
}

export function createJob(userId: string, raw: NewJob, now = Date.now()) {
  const v = newJobInput.parse(raw);
  const job = db().transaction((tx) => {
    let vehicle = tx.select().from(vehicles).where(eq(vehicles.plate, v.plate)).get();
    if (!vehicle) {
      if (!v.vehicle || !v.owner) throw new AppError("required");
      vehicle = tx.insert(vehicles).values({ ...v.vehicle, plate: v.plate, customerId: findOrCreateCustomer(tx, v.owner) }).returning().get();
    } else {
      const open = tx.select().from(jobs).where(and(eq(jobs.vehicleId, vehicle.id), ne(jobs.status, "done"), isNull(jobs.deletedAt))).get();
      if (open) throw new AppError("open_job", 409, { jobId: open.id });
      if (v.owner) {
        const customerId = findOrCreateCustomer(tx, v.owner);
        tx.update(vehicles).set({ customerId }).where(eq(vehicles.id, vehicle.id)).run();
        vehicle = { ...vehicle, customerId };
      }
    }
    const prefix = `${process.env.JOB_PREFIX || "SR"}-${dayStamp(now)}-`;
    const last = tx.select({ n: jobs.number }).from(jobs).where(like(jobs.number, `${prefix}%`)).orderBy(desc(jobs.number)).get();
    const seq = last ? Number(last.n.slice(prefix.length)) + 1 : 1;
    return tx.insert(jobs).values({
      number: prefix + String(seq).padStart(3, "0"), vehicleId: vehicle.id, customerId: vehicle.customerId,
      mileage: v.mileage, refrigerantType: vehicle.refrigerant, technicianId: userId, createdAt: now, updatedAt: now,
    }).returning().get();
  }, { behavior: "immediate" });
  audit(userId, "job_create", job.number);
  return job.id;
}

/* ---------- Read ---------- */
export const liveJob = (id: string) => {
  const j = db().select().from(jobs).where(and(eq(jobs.id, id), isNull(jobs.deletedAt))).get();
  if (!j) throw notFound();
  return j;
};

export function getJob(id: string) {
  const job = liveJob(id);
  const d = db();
  const report = d.select({ version: reports.version, publishedAt: reports.publishedAt }).from(reports).where(eq(reports.jobId, id)).orderBy(desc(reports.version)).get() ?? null;
  const link = d.select().from(reportLinks).where(eq(reportLinks.jobId, id)).orderBy(desc(reportLinks.createdAt), desc(sql`rowid`)).get() ?? null;
  const live = d.select().from(photos).where(and(eq(photos.jobId, id), isNull(photos.removedAt))).orderBy(photos.createdAt).all();
  return {
    job,
    vehicle: d.select().from(vehicles).where(eq(vehicles.id, job.vehicleId)).get()!,
    owner: d.select().from(customers).where(eq(customers.id, job.customerId)).get()!,
    technician: d.select({ id: users.id, name: users.name }).from(users).where(eq(users.id, job.technicianId)).get()!,
    readings: d.select().from(readings).where(eq(readings.jobId, id)).all(),
    inspection: d.select().from(inspectionItems).where(eq(inspectionItems.jobId, id)).all(),
    parts: d.select().from(parts).where(eq(parts.jobId, id)).orderBy(parts.createdAt).all(),
    photos: live.map((p) => ({ id: p.id, slot: p.slot, w: p.width, h: p.height })),
    report,
    link: link && { token: link.token, active: !link.revokedAt },
    changed: !!report && job.updatedAt > report.publishedAt,
  };
}
export type JobDetail = ReturnType<typeof getJob>;

/** What still blocks publication. Codes are translated by the interface. */
export function publishIssues(d: Pick<JobDetail, "job" | "photos">) {
  const { job } = d;
  const inspectionOnly = job.outcome === "inspection_only";
  const have = new Set(d.photos.map((p) => p.slot));
  const out: { code: "photo" | "faults" | "works" | "conclusion"; slot?: C.RequiredSlot; step: Status }[] = [];
  for (const slot of C.REQUIRED_SLOTS) {
    if (slot === "engine_after" && inspectionOnly) continue;
    if (!have.has(slot) && !job.photoExceptions[slot]?.trim()) {
      out.push({ code: "photo", slot, step: slot === "engine_before" ? "diagnosis" : slot === "engine_after" ? "recheck" : "intake" });
    }
  }
  if (!job.faults.length) out.push({ code: "faults", step: "diagnosis" });
  if (!inspectionOnly && !job.works.length && !job.workNote) out.push({ code: "works", step: "repair" });
  if (!job.conclusion) out.push({ code: "conclusion", step: "recheck" });
  return out;
}

/** Same defect found on an earlier visit of this car, plus parts still under warranty. For staff only. */
export function vehicleAlerts(vehicleId: string, beforeJob?: { id: string; createdAt: number; faults: string[] }, now = Date.now()) {
  const past = db().select().from(jobs).where(and(
    eq(jobs.vehicleId, vehicleId), isNull(jobs.deletedAt),
    ...(beforeJob ? [ne(jobs.id, beforeJob.id), lt(jobs.createdAt, beforeJob.createdAt)] : []),
  )).orderBy(desc(jobs.createdAt)).all();
  const recurring = (beforeJob?.faults ?? []).filter((f) => !C.NON_FAULTS.includes(f)).flatMap((fault) => {
    const hit = past.find((j) => j.faults.includes(fault));
    return hit ? [{ fault, at: hit.createdAt, jobId: hit.id }] : [];
  });
  const byId = new Map(past.map((j) => [j.id, j]));
  const warranties = past.length === 0 ? [] : db().select().from(parts).where(inArray(parts.jobId, [...byId.keys()])).all().flatMap((p) => {
    const done = byId.get(p.jobId)!.completedAt;
    if (!done || !p.warrantyMonths) return [];
    const until = addMonths(done, p.warrantyMonths);
    return until > now ? [{ id: p.id, name: p.name, until, jobId: p.jobId }] : [];
  });
  return { recurring, warranties };
}

export function listJobs(filter: { status?: Status | "active" | "today"; q?: string }) {
  const q = filter.q?.trim() ?? "";
  const plate = normalisePlate(q);
  const digits = q.replace(/\D/g, "").replace(/^0/, "");
  const where = [isNull(jobs.deletedAt)];
  if (q) {
    where.push(or(
      ...(plate ? [like(vehicles.plate, `%${plate}%`)] : []), like(customers.name, `%${q}%`), like(jobs.number, `%${q.toUpperCase()}%`),
      ...(digits.length >= 4 ? [like(customers.phone, `%${digits}%`)] : []),
    )!);
  } else if (filter.status === "active") where.push(ne(jobs.status, "done"));
  else if (filter.status === "today") where.push(sql`${jobs.createdAt} >= ${startOfToday()}`);
  else if (filter.status) where.push(eq(jobs.status, filter.status));
  const lastPublished = sql<number | null>`(select max(published_at) from reports where reports.job_id = ${jobs.id})`;
  return db().select({
    id: jobs.id, number: jobs.number, status: jobs.status, createdAt: jobs.createdAt, updatedAt: jobs.updatedAt, symptoms: jobs.symptoms, faults: jobs.faults,
    plate: vehicles.plate, make: vehicles.make, model: vehicles.model, owner: customers.name, technician: users.name, publishedAt: lastPublished,
  }).from(jobs).innerJoin(vehicles, eq(vehicles.id, jobs.vehicleId)).innerJoin(customers, eq(customers.id, jobs.customerId))
    .innerJoin(users, eq(users.id, jobs.technicianId)).where(and(...where)).orderBy(desc(jobs.createdAt)).limit(200).all();
}

export function jobCounts() {
  const rows = db().select({ status: jobs.status, n: sql<number>`count(*)` }).from(jobs).where(isNull(jobs.deletedAt)).groupBy(jobs.status).all();
  const by = Object.fromEntries(rows.map((r) => [r.status, r.n])) as Partial<Record<Status, number>>;
  const today = db().select({ n: sql<number>`count(*)` }).from(jobs).where(and(isNull(jobs.deletedAt), sql`${jobs.createdAt} >= ${startOfToday()}`)).get()!.n;
  return { ...by, today, active: (by.intake ?? 0) + (by.diagnosis ?? 0) + (by.repair ?? 0) + (by.recheck ?? 0) } as Partial<Record<Status, number>> & { today: number; active: number };
}

/* ---------- Update ---------- */
const has = (o: object | undefined) => !!o && Object.keys(o).length > 0;

/** Autosave. Only the fields that changed are sent, so two people can fill in different parts at once. */
export function patchJob(id: string, raw: JobPatch) {
  const p = patchInput.parse(raw);
  db().transaction((tx) => {
    const job = tx.select().from(jobs).where(and(eq(jobs.id, id), isNull(jobs.deletedAt))).get();
    if (!job) throw notFound();
    const { status, ...fields } = p.job ?? {};
    if (fields.technicianId && !tx.select().from(users).where(eq(users.id, fields.technicianId)).get()) throw new AppError("invalid");
    const advance = status && STATUS_ORDER.indexOf(status) > STATUS_ORDER.indexOf(job.status) ? { status } : {};
    const contentChanged = has(fields) || [p.photoExceptions, p.vehicle, p.owner, p.readings, p.inspection, p.parts].some(has);
    tx.update(jobs).set({
      ...fields, ...advance,
      ...(p.photoExceptions && { photoExceptions: Object.fromEntries(Object.entries({ ...job.photoExceptions, ...p.photoExceptions }).filter(([, v]) => v)) as Record<string, string> }),
      ...(contentChanged && { updatedAt: Date.now() }),
    }).where(eq(jobs.id, id)).run();
    if (has(p.vehicle)) tx.update(vehicles).set(p.vehicle!).where(eq(vehicles.id, job.vehicleId)).run();
    if (has(p.owner)) tx.update(customers).set(p.owner!).where(eq(customers.id, job.customerId)).run();
    for (const phase of ["before", "after"] as const) {
      const r = p.readings?.[phase];
      if (has(r)) tx.insert(readings).values({ jobId: id, phase, ...r }).onConflictDoUpdate({ target: [readings.jobId, readings.phase], set: r! }).run();
    }
    for (const [component, item] of Object.entries(p.inspection ?? {})) {
      if (has(item)) tx.insert(inspectionItems).values({ jobId: id, component, ...item }).onConflictDoUpdate({ target: [inspectionItems.jobId, inspectionItems.component], set: item! }).run();
    }
    for (const [partId, item] of Object.entries(p.parts ?? {})) {
      const existing = tx.select().from(parts).where(eq(parts.id, partId)).get();
      if (existing && existing.jobId !== id) throw new AppError("invalid");
      if (item === null) {
        tx.delete(parts).where(eq(parts.id, partId)).run();
        tx.update(photos).set({ removedAt: Date.now() }).where(and(eq(photos.jobId, id), inArray(photos.slot, [`part_old:${partId}`, `part_new:${partId}`]), isNull(photos.removedAt))).run();
      } else if (!existing) tx.insert(parts).values({ id: partId, jobId: id, ...item }).run();
      else if (has(item)) tx.update(parts).set(item).where(eq(parts.id, partId)).run();
    }
  }, { behavior: "immediate" });
}

/** The car was sold: attach this visit to another customer instead of overwriting the old one. */
export function changeOwner(id: string, raw: z.input<typeof ownerFields>) {
  const o = ownerFields.parse(raw);
  db().transaction((tx) => {
    const job = tx.select().from(jobs).where(and(eq(jobs.id, id), isNull(jobs.deletedAt))).get();
    if (!job) throw notFound();
    const customerId = findOrCreateCustomer(tx, o);
    tx.update(jobs).set({ customerId, updatedAt: Date.now() }).where(eq(jobs.id, id)).run();
    const latest = tx.select({ id: jobs.id }).from(jobs).where(and(eq(jobs.vehicleId, job.vehicleId), isNull(jobs.deletedAt))).orderBy(desc(jobs.createdAt)).get();
    if (latest?.id === id) tx.update(vehicles).set({ customerId }).where(eq(vehicles.id, job.vehicleId)).run();
  });
}

export function deleteJob(userId: string, id: string) {
  const job = liveJob(id);
  const now = Date.now();
  db().update(jobs).set({ deletedAt: now }).where(eq(jobs.id, id)).run();
  db().update(reportLinks).set({ revokedAt: now }).where(and(eq(reportLinks.jobId, id), isNull(reportLinks.revokedAt))).run();
  audit(userId, "job_delete", job.number);
}
