import { beforeAll, describe, expect, it } from "vitest";
import { fillJob, jpg, OWNER, VEHICLE } from "./helpers";
import sharp from "sharp";

type Mods = typeof import("@/lib/jobs") & typeof import("@/lib/report") & typeof import("@/lib/photos") & typeof import("@/lib/users") & typeof import("@/lib/auth") & typeof import("@/lib/vehicles");
let m: Mods, uid: string;
const DAY = 86400_000;

beforeAll(async () => {
  m = Object.assign({}, await import("@/lib/jobs"), await import("@/lib/report"), await import("@/lib/photos"),
    await import("@/lib/users"), await import("@/lib/auth"), await import("@/lib/vehicles")) as Mods;
  uid = m.createUser(null, { username: "Boss", name: "Boss", password: "long-enough-1", role: "owner" });
});

describe("publishing", () => {
  it("lists every missing item, then accepts a reason in place of a photo", async () => {
    const id = m.createJob(uid, { plate: "aaa 1", mileage: 10, vehicle: VEHICLE, owner: OWNER });
    expect(m.publishIssues(m.getJob(id)).map((i) => i.slot ?? i.code)).toEqual(
      ["front", "rear", "left", "right", "engine_before", "engine_after", "faults", "works", "conclusion"]);
    expect(() => m.publish(uid, id)).toThrow("not_ready");
    await fillJob(uid, id);
    m.removePhoto(m.getJob(id).photos.find((p) => p.slot === "rear")!.id);
    expect(m.publishIssues(m.getJob(id)).map((i) => i.slot)).toEqual(["rear"]);
    m.patchJob(id, { photoExceptions: { rear: "Car parked against the wall" } });
    expect(m.publish(uid, id)).toBe(1);
  });

  it("does not require repair items for an inspection-only visit, and never claims repair work", async () => {
    const id = m.createJob(uid, { plate: "AAA2", vehicle: VEHICLE, owner: OWNER });
    await fillJob(uid, id);
    m.removePhoto(m.getJob(id).photos.find((p) => p.slot === "engine_after")!.id);
    m.patchJob(id, { job: { outcome: "inspection_only" }, readings: { after: { ventC: 5 } } });
    expect(m.publishIssues(m.getJob(id))).toEqual([]);
    const s = m.buildSnapshot(id);
    expect([s.works, s.after, s.parts]).toEqual([[], null, []]);
  });

  it("keeps the published version unchanged until it is published again", async () => {
    const id = m.createJob(uid, { plate: "AAA3", vehicle: VEHICLE, owner: OWNER });
    await fillJob(uid, id);
    m.publish(uid, id);
    const token = m.getJob(id).link!.token;
    await new Promise((r) => setTimeout(r, 5));
    m.patchJob(id, { job: { conclusion: "Edited later" } });
    expect(m.getJob(id).changed).toBe(true);
    expect(m.reportByToken(token)!.snapshot.conclusion).toBe("Cold again.");
    m.publish(uid, id);
    expect(m.reportByToken(token)!).toMatchObject({ version: 2, snapshot: { conclusion: "Edited later" } });
    expect(m.getJob(id).changed).toBe(false);
  });
});

describe("customer privacy", () => {
  it("leaves the phone and full VIN out of the snapshot", async () => {
    const id = m.createJob(uid, { plate: "PRV1", vehicle: VEHICLE, owner: OWNER });
    await fillJob(uid, id);
    const s = m.buildSnapshot(id);
    const json = JSON.stringify(s);
    expect(json).not.toContain("123456789".slice(1));
    expect(json).not.toContain("60123456789");
    expect(json).not.toContain(VEHICLE.vin);
    expect(s.vehicle.vinTail).toBe("123456");
  });

  it("hides the seller's visits from the buyer", async () => {
    const t0 = Date.now() - 100 * DAY;
    const first = m.createJob(uid, { plate: "SOLD1", vehicle: VEHICLE, owner: OWNER }, t0);
    await fillJob(uid, first); m.publish(uid, first);
    const second = m.createJob(uid, { plate: "SOLD1" }, t0 + DAY);
    await fillJob(uid, second); m.publish(uid, second);
    expect(m.buildSnapshot(second).history).toHaveLength(1);
    const third = m.createJob(uid, { plate: "SOLD1", owner: { ...OWNER, name: "Buyer", phone: "0199999999" } }, t0 + 2 * DAY);
    expect(m.buildSnapshot(third).history).toEqual([]);
    expect(m.getJob(second).owner.name).toBe("Test Owner");
  });

  it("stops working after the link is turned off, and stays off when republished", async () => {
    const id = m.createJob(uid, { plate: "LNK1", vehicle: VEHICLE, owner: OWNER });
    await fillJob(uid, id); m.publish(uid, id);
    const old = m.getJob(id).link!.token;
    m.revokeLink(uid, id);
    expect(m.reportByToken(old)).toBeNull();
    m.publish(uid, id);
    expect(m.getJob(id).link!.active).toBe(false);
    m.createLink(uid, id);
    expect(m.reportByToken(m.getJob(id).link!.token)).not.toBeNull();
    expect(m.reportByToken(old)).toBeNull();
    m.deleteJob(uid, id);
    expect(() => m.getJob(id)).toThrow("not_found");
  });

  it("strips GPS metadata from uploads", async () => {
    const id = m.createJob(uid, { plate: "GPS1", vehicle: VEHICLE, owner: OWNER });
    const src = await sharp(await jpg()).withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitude: "3/1 5/1 0/1" } }).jpeg().toBuffer();
    expect((await sharp(src).metadata()).exif).toBeDefined();
    const p = await m.addPhoto(uid, id, "front", src);
    expect((await sharp(await m.readPhoto(p.id, "full")).metadata()).exif).toBeUndefined();
    await expect(m.addPhoto(uid, id, "rear", Buffer.from("not an image"))).rejects.toThrow("photo_type");
    await expect(m.addPhoto(uid, id, "../../x", src)).rejects.toThrow("invalid");
  });
});

describe("history", () => {
  it("flags a repeated fault and parts still under warranty", async () => {
    const t0 = Date.now() - 60 * DAY;
    const a = m.createJob(uid, { plate: "REP1", vehicle: VEHICLE, owner: OWNER }, t0);
    await fillJob(uid, a, ["gas_leak", "no_fault"]);
    m.patchJob(a, { parts: { [crypto.randomUUID()]: { name: "Condenser", warrantyMonths: 6 }, [crypto.randomUUID()]: { name: "Filter" } } });
    m.publish(uid, a);
    const b = m.createJob(uid, { plate: "REP1" });
    m.patchJob(b, { job: { faults: ["gas_leak", "no_fault", "blower"] } });
    const alerts = m.vehicleAlerts(m.getJob(b).vehicle.id, m.getJob(b).job);
    expect(alerts.recurring.map((r) => [r.fault, r.jobId])).toEqual([["gas_leak", a]]);
    expect(alerts.warranties.map((w) => w.name)).toEqual(["Condenser"]);
  });

  it("refuses a second open job for the same car", () => {
    const id = m.createJob(uid, { plate: "OPN 1", vehicle: VEHICLE, owner: OWNER });
    expect(() => m.createJob(uid, { plate: "opn1" })).toThrow("open_job");
    expect(m.lookupPlate("opn-1").openJobId).toBe(id);
  });

  it("merges edits from two people", () => {
    const id = m.createJob(uid, { plate: "TWO1", vehicle: VEHICLE, owner: OWNER });
    m.patchJob(id, { readings: { before: { ventC: 14 } } });
    m.patchJob(id, { readings: { before: { lowPsi: 20 } }, inspection: { compressor: { status: "ok" } } });
    m.patchJob(id, { inspection: { compressor: { note: "quiet" } } });
    const d = m.getJob(id);
    expect(d.readings[0]).toMatchObject({ ventC: 14, lowPsi: 20 });
    expect(d.inspection[0]).toMatchObject({ status: "ok", note: "quiet" });
  });
});

describe("accounts", () => {
  it("locks after repeated failures and signs out disabled staff", () => {
    const id = m.createUser(uid, { username: "tech", name: "Tech", password: "long-enough-2", role: "technician" });
    const token = m.login("TECH ", "long-enough-2");
    expect(m.userForToken(token)?.id).toBe(id);
    expect(m.userForToken(token)).not.toHaveProperty("passwordHash");
    m.updateUser(uid, id, { active: false });
    expect(m.userForToken(token)).toBeNull();
    for (let i = 0; i < 8; i++) expect(() => m.login("tech", "wrong")).toThrow("bad_login");
    expect(() => m.login("tech", "long-enough-2")).toThrow("too_many");
  });
  it("keeps the last owner account", () => {
    expect(() => m.updateUser(uid, uid, { active: false })).toThrow("last_owner");
    expect(() => m.createUser(uid, { username: "x", name: "x", password: "short", role: "technician" })).toThrow("weak_password");
  });
});
