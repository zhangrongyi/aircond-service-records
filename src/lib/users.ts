import { and, eq } from "drizzle-orm";
import { db, sessions, users } from "@/db";
import { hashPassword, type User } from "./auth";
import { AppError, notFound } from "./errors";
import { audit } from "./audit";

export const MIN_PASSWORD = 10;
const checkPassword = (p: string) => { if (p.length < MIN_PASSWORD) throw new AppError("weak_password"); };

export const listUsers = (): User[] =>
  db().select().from(users).orderBy(users.createdAt).all().map(({ passwordHash: _, ...u }) => u);

export function createUser(actorId: string | null, v: { username: string; name: string; password: string; role: "owner" | "technician" }) {
  checkPassword(v.password);
  const username = v.username.trim().toLowerCase();
  if (db().select().from(users).where(eq(users.username, username)).get()) throw new AppError("username_taken", 409);
  const u = db().insert(users).values({ username, name: v.name.trim(), role: v.role, passwordHash: hashPassword(v.password) }).returning().get();
  audit(actorId, "staff_create", u.name);
  return u.id;
}

export function updateUser(actorId: string, id: string, v: { active?: boolean; password?: string; role?: "owner" | "technician" }) {
  const u = db().select().from(users).where(eq(users.id, id)).get();
  if (!u) throw notFound();
  if (v.password !== undefined) checkPassword(v.password);
  if (u.role === "owner" && u.active && (v.active === false || v.role === "technician")) {
    const owners = db().select().from(users).where(and(eq(users.role, "owner"), eq(users.active, true))).all();
    if (owners.length < 2) throw new AppError("last_owner");
  }
  db().update(users).set({
    ...(v.active !== undefined && { active: v.active }),
    ...(v.role && { role: v.role }),
    ...(v.password && { passwordHash: hashPassword(v.password) }),
  }).where(eq(users.id, id)).run();
  // A disabled account or changed password must sign out every device straight away.
  if (v.active === false || v.password) db().delete(sessions).where(eq(sessions.userId, id)).run();
  audit(actorId, "staff_update", u.name);
}
