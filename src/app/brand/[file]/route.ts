import fs from "node:fs/promises";
import path from "node:path";
import { dataDir } from "@/db";

export const dynamic = "force-dynamic";
const TYPES: Record<string, string> = { "logo.webp": "image/webp", "icon.png": "image/png" };

/** The shop's own logo from the data directory, or the neutral one in public/. Only these two names are ever read. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!Object.hasOwn(TYPES, file)) return new Response(null, { status: 404 });
  const body = await fs.readFile(path.join(dataDir(), "brand", file))
    .catch(() => fs.readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", file)));
  return new Response(new Uint8Array(body), { headers: { "Content-Type": TYPES[file], "Cache-Control": "public, max-age=3600" } });
}
