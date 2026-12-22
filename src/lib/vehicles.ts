import { and, desc, eq, isNull, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import { customers, db, jobs, parts, vehicles } from "@/db";
import { audit } from "./audit";
import { AppError, notFound } from "./errors";
import { normalisePlate } from "./format";
import { NON_FAULTS } from "./catalog";
import { vehicleAlerts } from "./jobs";

export function listVehicles(query = "") {
  const q = query.trim();
  const plate = normalisePlate(q);
  const digits = q.replace(/\D/g, "").replace(/^0/, "");
  const live = sql`from jobs where jobs.vehicle_id = ${vehicles.id} and jobs.deleted_at is null`;
  return db().select({
    id: vehicles.id, plate: vehicles.plate, make: vehicles.make, model: vehicles.model, year: vehicles.year, owner: customers.name, phone: customers.phone,
    visits: sql<number>`(select count(*) ${live})`, lastAt: sql<number | null>`(select max(jobs.created_at) ${live})`,
  }).from(vehicles).innerJoin(customers, eq(customers.id, vehicles.customerId))
    .where(q ? or(
      ...(plate ? [like(vehicles.plate, `%${plate}%`)] : []), like(customers.name, `%${q}%`),
      sql`${vehicles.make} || ' ' || ${vehicles.model} like ${`%${q}%`}`,
      ...(digits.length >= 4 ? [like(customers.phone, `%${digits}%`)] : []),
    ) : undefined)
    .orderBy(desc(sql`(select max(jobs.created_at) ${live})`)).limit(200).all();
}

export function getVehicle(id: string) {
  const vehicle = db().select().from(vehicles).where(eq(vehicles.id, id)).get();
  if (!vehicle) throw notFound();
  const owner = db().select().from(customers).where(eq(customers.id, vehicle.customerId)).get()!;
  const visits = db().select({ job: jobs, owner: customers.name }).from(jobs).innerJoin(customers, eq(customers.id, jobs.customerId))
    .where(and(eq(jobs.vehicleId, id), isNull(jobs.deletedAt))).orderBy(desc(jobs.createdAt)).all();
  return {
    vehicle, owner,
    visits: visits.map(({ job, owner: ownerName }, i) => {
      const earlier = visits.slice(i + 1);
      return {
        id: job.id, number: job.number, at: job.createdAt, status: job.status, mileage: job.mileage, faults: job.faults, works: job.works, conclusion: job.conclusion,
        otherOwner: job.customerId === vehicle.customerId ? null : ownerName,
        recurring: job.faults.filter((f) => !NON_FAULTS.includes(f) && earlier.some((e) => e.job.faults.includes(f))),
        parts: db().select().from(parts).where(eq(parts.jobId, job.id)).orderBy(parts.createdAt).all().map((p) => p.name),
      };
    }),
    warranties: vehicleAlerts(id).warranties,
  };
}

export const vehicleInput = z.object({ plate: z.string().transform(normalisePlate).pipe(z.string().min(2).max(12)) });
export function updatePlate(userId: string, id: string, raw: unknown) {
  const { plate } = vehicleInput.parse(raw);
  const v = db().select().from(vehicles).where(eq(vehicles.id, id)).get();
  if (!v) throw notFound();
  const clash = db().select().from(vehicles).where(eq(vehicles.plate, plate)).get();
  if (clash && clash.id !== id) throw new AppError("plate_taken", 409);
  db().update(vehicles).set({ plate }).where(eq(vehicles.id, id)).run();
  audit(userId, "vehicle_update", `${v.plate} → ${plate}`);
}
