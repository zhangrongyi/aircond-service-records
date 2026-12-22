/** 备份数据库、全部照片和店铺标志到 backups/日期时间/。系统运行中也可以执行。 */
import fs from "node:fs";
import path from "node:path";
import { dataDir, db } from "../src/db";

try { process.loadEnvFile(".env"); } catch { /* .env 是可选的 */ }
(async () => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
  const dir = path.resolve(process.env.BACKUP_DIR || "backups", stamp);
  fs.mkdirSync(dir, { recursive: true });
  await db().$client.backup(path.join(dir, "records.db")); // a consistent copy even while staff are saving
  for (const name of ["uploads", "brand"]) {
    const from = path.join(dataDir(), name);
    if (fs.existsSync(from)) fs.cpSync(from, path.join(dir, name), { recursive: true });
  }
  console.log(`备份完成：${dir}`);
})();
