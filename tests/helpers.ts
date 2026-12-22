import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "records-test-"));

export const VEHICLE = { make: "Perodua", model: "Myvi", year: 2019, vin: "PM2TEST0000123456", powertrain: "petrol" as const, refrigerant: "R134a" };
export const OWNER = { name: "Test Owner", phone: "012-345 6789", lang: "en" as const };
export const jpg = () => sharp({ create: { width: 900, height: 600, channels: 3, background: "#456" } }).jpeg().toBuffer();

export async function fillJob(userId: string, jobId: string, faults = ["gas_leak"]) {
  const { addPhoto } = await import("@/lib/photos");
  const { patchJob } = await import("@/lib/jobs");
  const { REQUIRED_SLOTS } = await import("@/lib/catalog");
  const img = await jpg();
  for (const s of REQUIRED_SLOTS) await addPhoto(userId, jobId, s, img);
  patchJob(jobId, { job: { faults, works: ["leak_repair"], conclusion: "Cold again." } });
}
