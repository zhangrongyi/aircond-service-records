import fs from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/db";

/** The only place that knows where photo files live. Swap these two functions to move to cloud storage. */
const file = (key: string) => path.join(dataDir(), "uploads", key);

export async function putFile(key: string, body: Buffer) {
  await fs.mkdir(path.dirname(file(key)), { recursive: true });
  await fs.writeFile(file(key), body);
}
export const getFile = (key: string) => fs.readFile(file(key));
