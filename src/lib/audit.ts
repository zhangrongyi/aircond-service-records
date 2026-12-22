import { desc, eq } from "drizzle-orm";
import { auditLogs, db, users } from "@/db";

export function audit(userId: string | null, action: string, target = "") {
  db().insert(auditLogs).values({ userId, action, target }).run();
}
export const recentAudit = (limit = 60) =>
  db().select({ id: auditLogs.id, action: auditLogs.action, target: auditLogs.target, at: auditLogs.at, name: users.name })
    .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.userId)).orderBy(desc(auditLogs.at)).limit(limit).all();
