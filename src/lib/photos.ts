import { and, eq, isNull } from "drizzle-orm";
import sharp, { type OutputInfo } from "sharp";
import { db, jobs, photos } from "@/db";
import { isValidSlot, REQUIRED_SLOTS } from "./catalog";
import { AppError, notFound } from "./errors";
import { getFile, putFile } from "./storage";

export const MAX_BYTES = 30 * 1024 * 1024;
const MAX_PER_SLOT = 12;
export type PhotoSize = "full" | "thumb";
const key = (jobId: string, id: string, size: PhotoSize) => `${jobId}/${id}-${size}.jpg`;

export async function addPhoto(userId: string, jobId: string, slot: string, body: Buffer) {
  if (!isValidSlot(slot)) throw new AppError("invalid");
  if (body.length > MAX_BYTES) throw new AppError("photo_size", 413);
  const job = db().select().from(jobs).where(and(eq(jobs.id, jobId), isNull(jobs.deletedAt))).get();
  if (!job) throw notFound();

  const id = crypto.randomUUID();
  let full: { data: Buffer; info: OutputInfo }, thumb: Buffer;
  try {
    // Re-encoding drops all metadata, including the GPS position phones write into photos.
    const src = sharp(body, { limitInputPixels: 80_000_000 }).rotate();
    full = await src.clone().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
    thumb = await sharp(full.data).resize(720, 720, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 76 }).toBuffer();
  } catch {
    throw new AppError("photo_type", 415);
  }
  await putFile(key(jobId, id, "full"), full.data);
  await putFile(key(jobId, id, "thumb"), thumb);

  return db().transaction((tx) => {
    const live = and(eq(photos.jobId, jobId), eq(photos.slot, slot), isNull(photos.removedAt));
    const now = Date.now();
    if ((REQUIRED_SLOTS as readonly string[]).includes(slot)) {
      tx.update(photos).set({ removedAt: now }).where(live).run(); // one photo per required angle
    } else if (tx.select().from(photos).where(live).all().length >= MAX_PER_SLOT) {
      throw new AppError("invalid");
    }
    tx.insert(photos).values({ id, jobId, slot, width: full.info.width, height: full.info.height, createdBy: userId }).run();
    const cur = tx.select({ x: jobs.photoExceptions }).from(jobs).where(eq(jobs.id, jobId)).get()!;
    const { [slot]: _, ...photoExceptions } = cur.x;
    tx.update(jobs).set({ photoExceptions, updatedAt: now }).where(eq(jobs.id, jobId)).run();
    return { id, slot, w: full.info.width, h: full.info.height };
  });
}

export function removePhoto(id: string) {
  const p = db().select().from(photos).where(and(eq(photos.id, id), isNull(photos.removedAt))).get();
  if (!p) throw notFound();
  const now = Date.now();
  db().update(photos).set({ removedAt: now }).where(eq(photos.id, id)).run();
  db().update(jobs).set({ updatedAt: now }).where(eq(jobs.id, p.jobId)).run();
}

export async function readPhoto(id: string, size: PhotoSize) {
  const p = db().select().from(photos).where(eq(photos.id, id)).get();
  if (!p) throw notFound();
  return getFile(key(p.jobId, id, size)).catch(() => { throw notFound(); });
}
