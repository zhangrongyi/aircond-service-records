import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

export const dataDir = () => path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || "./data");

type DB = BetterSQLite3Database<typeof schema> & { $client: Database.Database };
const g = globalThis as unknown as { __db?: DB };

function open(): DB {
  fs.mkdirSync(dataDir(), { recursive: true });
  const sqlite = new Database(path.join(dataDir(), "records.db"));
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  const d = drizzle(sqlite, { schema }) as DB;
  migrate(d, { migrationsFolder: path.resolve(/* turbopackIgnore: true */ process.cwd(), "drizzle") });
  return d;
}

/** Opened on first use, so `next build` never touches the shop's data. */
export const db = () => (g.__db ??= open());
export * from "./schema";
