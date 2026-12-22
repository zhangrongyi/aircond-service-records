import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { db, loginAttempts, sessions, users } from "@/db";
import { AppError } from "./errors";
import { audit } from "./audit";

export const SESSION_COOKIE = "ka_session";
export const SESSION_MS = 30 * 24 * 3600_000;
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60_000;

export type User = Omit<typeof users.$inferSelect, "passwordHash">;

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(password, salt, 64).toString("hex")}`;
}
function verify(password: string, stored: string) {
  const [salt, hash] = stored.split(":").map((x) => Buffer.from(x, "hex"));
  return timingSafeEqual(scryptSync(password, salt, 64), hash);
}
const DUMMY = hashPassword(randomBytes(12).toString("hex"));
const sha = (v: string) => createHash("sha256").update(v).digest("hex");

export function login(username: string, password: string) {
  const key = username.trim().toLowerCase();
  const now = Date.now();
  const attempt = db().select().from(loginAttempts).where(eq(loginAttempts.key, key)).get();
  const fresh = !attempt || now - attempt.windowStart > WINDOW_MS;
  if (!fresh && attempt.count >= MAX_ATTEMPTS) throw new AppError("too_many", 429);

  const user = db().select().from(users).where(eq(users.username, key)).get();
  // Hash even for unknown names, so response time doesn't reveal which usernames exist.
  const ok = verify(password, user?.passwordHash ?? DUMMY);
  if (!user || !ok || !user.active) {
    const next = { count: fresh ? 1 : attempt.count + 1, windowStart: fresh ? now : attempt.windowStart };
    db().insert(loginAttempts).values({ key, ...next }).onConflictDoUpdate({ target: loginAttempts.key, set: next }).run();
    throw new AppError("bad_login", 401);
  }
  db().delete(loginAttempts).where(eq(loginAttempts.key, key)).run();
  db().delete(sessions).where(lt(sessions.expiresAt, now)).run();
  const token = randomBytes(32).toString("base64url");
  db().insert(sessions).values({ id: sha(token), userId: user.id, expiresAt: now + SESSION_MS }).run();
  audit(user.id, "login");
  return token;
}

export function logout(token: string) {
  db().delete(sessions).where(eq(sessions.id, sha(token))).run();
}

export function userForToken(token: string | undefined): User | null {
  if (!token) return null;
  const row = db().select({ user: users, expiresAt: sessions.expiresAt }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId)).where(eq(sessions.id, sha(token))).get();
  if (!row || row.expiresAt < Date.now() || !row.user.active) return null;
  const { passwordHash: _, ...user } = row.user;
  return user;
}
