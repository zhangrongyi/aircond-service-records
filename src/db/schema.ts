import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const now = (name: string) => integer(name).notNull().$defaultFn(() => Date.now());

export const users = sqliteTable("users", {
  id: id(),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  role: text("role", { enum: ["owner", "technician"] }).notNull(),
  passwordHash: text("password_hash").notNull(),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: now("created_at"),
});

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(), // SHA-256 of the cookie value; the cookie itself is never stored
  userId: text("user_id").notNull().references(() => users.id),
  expiresAt: integer("expires_at").notNull(),
});

export const loginAttempts = sqliteTable("login_attempts", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: integer("window_start").notNull(),
});

export const customers = sqliteTable("customers", {
  id: id(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  lang: text("lang", { enum: ["en", "ms", "zh"] }).notNull().default("en"),
  createdAt: now("created_at"),
}, (t) => [index("customers_phone").on(t.phone)]);

export const vehicles = sqliteTable("vehicles", {
  id: id(),
  plate: text("plate").notNull().unique(), // normalised: upper case, no spaces
  make: text("make").notNull(),
  model: text("model").notNull(),
  year: integer("year"),
  vin: text("vin").notNull().default(""),
  powertrain: text("powertrain", { enum: ["petrol", "diesel", "hybrid", "ev"] }).notNull().default("petrol"),
  refrigerant: text("refrigerant").notNull().default(""),
  customerId: text("customer_id").notNull().references(() => customers.id), // current owner
  createdAt: now("created_at"),
});

export const jobs = sqliteTable("jobs", {
  id: id(),
  number: text("number").notNull().unique(),
  vehicleId: text("vehicle_id").notNull().references(() => vehicles.id),
  // Owner at the time of this visit. Stays correct after the car changes hands.
  customerId: text("customer_id").notNull().references(() => customers.id),
  status: text("status", { enum: ["intake", "diagnosis", "repair", "recheck", "done"] }).notNull().default("intake"),
  mileage: integer("mileage"),
  symptoms: text("symptoms", { mode: "json" }).$type<string[]>().notNull().default([]),
  symptomNote: text("symptom_note").notNull().default(""),
  conditionNote: text("condition_note").notNull().default(""),
  faults: text("faults", { mode: "json" }).$type<string[]>().notNull().default([]),
  diagnosis: text("diagnosis").notNull().default(""),
  recommendation: text("recommendation").notNull().default(""),
  outcome: text("outcome", { enum: ["repaired", "inspection_only"] }).notNull().default("repaired"),
  works: text("works", { mode: "json" }).$type<string[]>().notNull().default([]),
  workNote: text("work_note").notNull().default(""),
  refrigerantType: text("refrigerant_type").notNull().default(""),
  recoveredG: integer("recovered_g"),
  chargedG: integer("charged_g"),
  oilType: text("oil_type").notNull().default(""),
  oilAddedMl: integer("oil_added_ml"),
  conclusion: text("conclusion").notNull().default(""),
  careAdvice: text("care_advice").notNull().default(""),
  nextCheckDate: text("next_check_date").notNull().default(""), // YYYY-MM-DD
  photoExceptions: text("photo_exceptions", { mode: "json" }).$type<Record<string, string>>().notNull().default({}),
  technicianId: text("technician_id").notNull().references(() => users.id),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
  completedAt: integer("completed_at"),
  deletedAt: integer("deleted_at"),
}, (t) => [index("jobs_vehicle").on(t.vehicleId), index("jobs_status").on(t.status)]);

export const readings = sqliteTable("readings", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  phase: text("phase", { enum: ["before", "after"] }).notNull(),
  ambientC: real("ambient_c"),
  ventC: real("vent_c"),
  lowPsi: real("low_psi"),
  highPsi: real("high_psi"),
  rpm: integer("rpm"),
  airMode: text("air_mode").notNull().default(""), // recirculate | fresh
  fanSpeed: text("fan_speed").notNull().default(""), // low | medium | high
}, (t) => [uniqueIndex("readings_job_phase").on(t.jobId, t.phase)]);

export const inspectionItems = sqliteTable("inspection_items", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  component: text("component").notNull(),
  status: text("status", { enum: ["ok", "attention", "action", "unchecked"] }).notNull().default("unchecked"),
  note: text("note").notNull().default(""),
}, (t) => [uniqueIndex("inspection_job_component").on(t.jobId, t.component)]);

export const parts = sqliteTable("parts", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  name: text("name").notNull().default(""),
  brand: text("brand").notNull().default(""),
  partNo: text("part_no").notNull().default(""),
  grade: text("grade").notNull().default(""), // original | oem | aftermarket | reconditioned
  qty: integer("qty").notNull().default(1),
  warrantyMonths: integer("warranty_months"),
  createdAt: now("created_at"),
});

export const photos = sqliteTable("photos", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  slot: text("slot").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  createdBy: text("created_by").notNull().references(() => users.id),
  createdAt: now("created_at"),
  removedAt: integer("removed_at"), // files stay on disk because published versions may still show them
}, (t) => [index("photos_job").on(t.jobId)]);

/** One frozen copy per publication. Editing the job later never changes what was published. */
export const reports = sqliteTable("reports", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  version: integer("version").notNull(),
  snapshot: text("snapshot", { mode: "json" }).$type<import("@/lib/report-types").Snapshot>().notNull(),
  publishedBy: text("published_by").notNull().references(() => users.id),
  publishedAt: now("published_at"),
}, (t) => [uniqueIndex("reports_job_version").on(t.jobId, t.version)]);

export const reportLinks = sqliteTable("report_links", {
  id: id(),
  jobId: text("job_id").notNull().references(() => jobs.id),
  token: text("token").notNull().unique(),
  createdAt: now("created_at"),
  revokedAt: integer("revoked_at"),
}, (t) => [index("links_job").on(t.jobId)]);

export const auditLogs = sqliteTable("audit_logs", {
  id: id(),
  userId: text("user_id"),
  action: text("action").notNull(),
  target: text("target").notNull().default(""),
  at: now("at"),
}, (t) => [index("audit_at").on(t.at)]);

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
