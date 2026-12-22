import { randomBytes } from "node:crypto";
import { and, desc, eq, isNull, lt, ne } from "drizzle-orm";
import { db, jobs, reportLinks, reports } from "@/db";
import * as C from "./catalog";
import { audit } from "./audit";
import { AppError } from "./errors";
import { getJob, publishIssues, type JobDetail } from "./jobs";
import type { ReadingData, SnapPhoto, Snapshot } from "./report-types";
import { getShop } from "./settings";

const reading = (d: JobDetail, phase: "before" | "after"): ReadingData | null => {
  const r = d.readings.find((x) => x.phase === phase);
  if (!r || [r.ambientC, r.ventC, r.lowPsi, r.highPsi, r.rpm].every((v) => v === null)) return null;
  const { ambientC, ventC, lowPsi, highPsi, rpm, airMode, fanSpeed } = r;
  return { ambientC, ventC, lowPsi, highPsi, rpm, airMode, fanSpeed };
};

/** Picks the customer-facing fields one by one: a phone number or full VIN can't slip in with a new column. */
export function buildSnapshot(jobId: string, now = Date.now()): Snapshot {
  const d = getJob(jobId);
  const { job, vehicle: v, owner } = d;
  const inspectionOnly = job.outcome === "inspection_only";
  const pick = (slot: string): SnapPhoto[] => d.photos.filter((p) => p.slot === slot).map(({ id, w, h }) => ({ id, w, h }));

  // Same car AND same owner: after a sale, the buyer must not see the seller's visits.
  const history = db().select().from(jobs).where(and(
    eq(jobs.vehicleId, job.vehicleId), eq(jobs.customerId, job.customerId), eq(jobs.status, "done"),
    isNull(jobs.deletedAt), ne(jobs.id, jobId), lt(jobs.createdAt, job.createdAt),
  )).orderBy(desc(jobs.createdAt)).all();

  return {
    number: job.number, visitAt: job.createdAt, completedAt: job.completedAt ?? now, outcome: job.outcome,
    technician: d.technician.name, ownerName: owner.name, ownerLang: owner.lang,
    vehicle: {
      plate: v.plate, make: v.make, model: v.model, year: v.year, vinTail: v.vin.length > 6 ? v.vin.slice(-6) : "",
      powertrain: v.powertrain, refrigerant: job.refrigerantType || v.refrigerant, mileage: job.mileage,
    },
    symptoms: job.symptoms, symptomNote: job.symptomNote, conditionNote: job.conditionNote,
    faults: job.faults, diagnosis: job.diagnosis, recommendation: job.recommendation,
    works: inspectionOnly ? [] : job.works, workNote: inspectionOnly ? "" : job.workNote,
    gas: inspectionOnly
      ? { type: "", recoveredG: null, chargedG: null, oilType: "", oilAddedMl: null }
      : { type: job.refrigerantType, recoveredG: job.recoveredG, chargedG: job.chargedG, oilType: job.oilType, oilAddedMl: job.oilAddedMl },
    before: reading(d, "before"), after: inspectionOnly ? null : reading(d, "after"),
    inspection: C.componentsFor(v.powertrain).map(({ code }) => {
      const it = d.inspection.find((x) => x.component === code);
      return { component: code, status: it?.status ?? "unchecked", note: it?.note ?? "", photos: pick(`component:${code}`) };
    }),
    parts: inspectionOnly ? [] : d.parts.filter((p) => p.name).map((p) => ({
      name: p.name, brand: p.brand, partNo: p.partNo, grade: p.grade, qty: p.qty, warrantyMonths: p.warrantyMonths,
      oldPhotos: pick(`part_old:${p.id}`), newPhotos: pick(`part_new:${p.id}`),
    })),
    photos: Object.fromEntries([...C.REQUIRED_SLOTS, "condition", "work"]
      .filter((s) => !(inspectionOnly && (s === "engine_after" || s === "work"))).map((s) => [s, pick(s)])),
    photoExceptions: job.photoExceptions,
    conclusion: job.conclusion, careAdvice: job.careAdvice, nextCheckDate: job.nextCheckDate,
    history: history.map((h) => ({ number: h.number, visitAt: h.createdAt, mileage: h.mileage, faults: h.faults, works: h.outcome === "repaired" ? h.works : [] })),
    shop: getShop(),
  };
}

const newToken = () => randomBytes(24).toString("base64url"); // 192 bits

export function publish(userId: string, jobId: string, now = Date.now()) {
  const d = getJob(jobId);
  const issues = publishIssues(d);
  if (issues.length) throw new AppError("not_ready", 409, issues);
  const snapshot = buildSnapshot(jobId, now);
  const version = (d.report?.version ?? 0) + 1;
  db().transaction((tx) => {
    tx.insert(reports).values({ jobId, version, snapshot, publishedBy: userId, publishedAt: now }).run();
    tx.update(jobs).set({ status: "done", completedAt: d.job.completedAt ?? now }).where(eq(jobs.id, jobId)).run();
    // A link the owner turned off stays off; republishing must not quietly reopen it.
    if (!d.link) tx.insert(reportLinks).values({ jobId, token: newToken() }).run();
  });
  audit(userId, "report_publish", `${d.job.number} v${version}`);
  return version;
}

export function revokeLink(userId: string, jobId: string) {
  const d = getJob(jobId);
  db().update(reportLinks).set({ revokedAt: Date.now() }).where(and(eq(reportLinks.jobId, jobId), isNull(reportLinks.revokedAt))).run();
  audit(userId, "link_revoke", d.job.number);
}

export function createLink(userId: string, jobId: string) {
  const d = getJob(jobId);
  if (!d.report) throw new AppError("not_ready", 409);
  db().transaction((tx) => {
    tx.update(reportLinks).set({ revokedAt: Date.now() }).where(and(eq(reportLinks.jobId, jobId), isNull(reportLinks.revokedAt))).run();
    tx.insert(reportLinks).values({ jobId, token: newToken() }).run();
  });
  audit(userId, "link_create", d.job.number);
}

export function reportByToken(token: string) {
  const row = db().select({ jobId: reportLinks.jobId }).from(reportLinks).innerJoin(jobs, eq(jobs.id, reportLinks.jobId))
    .where(and(eq(reportLinks.token, token), isNull(reportLinks.revokedAt), isNull(jobs.deletedAt))).get();
  if (!row) return null;
  return db().select().from(reports).where(eq(reports.jobId, row.jobId)).orderBy(desc(reports.version)).get() ?? null;
}

/** A report link opens only the photos printed in its current version. */
export const snapshotPhotoIds = (s: Snapshot) => new Set([
  ...Object.values(s.photos).flat(), ...s.inspection.flatMap((i) => i.photos), ...s.parts.flatMap((p) => [...p.oldPhotos, ...p.newPhotos]),
].map((p) => p.id));
