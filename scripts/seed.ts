/**
 * 演示数据。写入独立的 data-demo 目录，不会碰到正式资料（data 目录）。
 * 所有车辆、车主和电话都是虚构的。下面的默认密码是公开的，只能在自己的电脑上使用。
 * 放到别人能打开的服务器时，必须用 DEMO_BOSS_PASSWORD 和 DEMO_TECH_PASSWORD 换掉。
 */
import fs from "node:fs";
import path from "node:path";

process.env.DATA_DIR = path.resolve(process.env.DEMO_DATA_DIR || "data-demo");
export const DEMO_OWNER = { username: "boss", password: process.env.DEMO_BOSS_PASSWORD || "demo-boss-2026" };
export const DEMO_TECH = { username: "meng", password: process.env.DEMO_TECH_PASSWORD || "demo-meng-2026" };

(async () => {
  if (fs.existsSync(path.join(process.env.DATA_DIR!, "records.db"))) return console.log("演示数据已存在，没有改动。要重来，请先删除演示数据目录。");
  const { createUser } = await import("../src/lib/users");
  const { createJob, patchJob, getJob } = await import("../src/lib/jobs");
  const { addPhoto } = await import("../src/lib/photos");
  const { publish } = await import("../src/lib/report");
  const { saveShop, getShop } = await import("../src/lib/settings");
  const { db, jobs } = await import("../src/db");
  const { eq } = await import("drizzle-orm");
  const { demoArt } = await import("./demo-art");

  const boss = createUser(null, { ...DEMO_OWNER, name: "Boss (Demo)", role: "owner" });
  const meng = createUser(boss, { ...DEMO_TECH, name: "Ah Meng (Demo)", role: "technician" });
  saveShop({ ...getShop(), warranty: {
    en: "Demo text. Replace it with the shop's own warranty terms in Settings.",
    ms: "Teks demo. Gantikan dengan terma waranti kedai di Tetapan.",
    zh: "演示文字，请在“设置”里换成本店的保修说明。",
  } });

  const DAY = 86400_000, now = Date.now();
  const cars = { myvi: ["#b8322a", "DMO 1234"], city: ["#8d99a4", "DMO 5678"], bmw: ["#23364d", "DMO 88"], x70: ["#e8ebee", "DMO 2020"] } as const;
  const art = Object.fromEntries(await Promise.all(Object.entries(cars).map(async ([k, [c, p]]) => [k, await demoArt(c, p)]))) as Record<keyof typeof cars, Awaited<ReturnType<typeof demoArt>>>;
  const shoot = async (job: string, car: keyof typeof cars, slots: (keyof (typeof art)["myvi"])[]) => { for (const s of slots) await addPhoto(meng, job, s, art[car][s]); };
  const corners = ["front", "rear", "left", "right"] as const;
  const finish = (id: string, at: number) => { db().update(jobs).set({ updatedAt: at - 1 }).where(eq(jobs.id, id)).run(); publish(meng, id, at); };
  const settings = { rpm: 1500, airMode: "recirculate", fanSpeed: "high" };

  // 1. Myvi, three months ago: condenser leak, part still under warranty
  let id = createJob(meng, { plate: cars.myvi[1], mileage: 68200,
    vehicle: { make: "Perodua", model: "Myvi 1.5", year: 2019, vin: "DEMO0000000123456", powertrain: "petrol", refrigerant: "R134a" },
    owner: { name: "Aisyah (Demo)", phone: "", lang: "en" } }, now - 95 * DAY);
  await shoot(id, "myvi", [...corners, "engine_before", "engine_after"]);
  const condenser = crypto.randomUUID();
  patchJob(id, {
    job: { symptoms: ["gas_low", "warm_in_traffic"], symptomNote: "Gas was refilled twice this year at another workshop.", faults: ["gas_leak", "condenser"],
      diagnosis: "The condenser at the front of the car was leaking at its lower corner. Gas escaped slowly, so each refill only lasted a few months.",
      recommendation: "Replace the condenser, then vacuum and refill the system.", works: ["leak_test", "condenser_replace", "vacuum", "gas_service"],
      refrigerantType: "R134a", recoveredG: 210, chargedG: 430, conclusion: "Leaking condenser replaced. Cooling is back to normal.", careAdvice: "Rinse the front grille gently when you wash the car." },
    readings: { before: { ventC: 16.4, ambientC: 33, lowPsi: 18, highPsi: 120, ...settings }, after: { ventC: 6.1, ambientC: 33, lowPsi: 32, highPsi: 205, ...settings } },
    inspection: { condenser: { status: "action", note: "Oil stain and leak at the lower corner." }, compressor: { status: "ok" }, condenser_fan: { status: "ok" }, piping: { status: "ok" }, filter: { status: "attention", note: "Starting to get dusty." } },
    parts: { [condenser]: { name: "Condenser", brand: "Demo brand", grade: "oem", qty: 1, warrantyMonths: 6 } },
  });
  await addPhoto(meng, id, `part_old:${condenser}`, art.myvi.part_old);
  await addPhoto(meng, id, `part_new:${condenser}`, art.myvi.part_new);
  finish(id, now - 95 * DAY + 5 * 3600_000);

  // 2. Same Myvi, yesterday: gas leak again, from a different place
  id = createJob(meng, { plate: cars.myvi[1], mileage: 71850 }, now - DAY);
  await shoot(id, "myvi", [...corners, "engine_before", "engine_after"]);
  const valve = crypto.randomUUID(), filter = crypto.randomUUID();
  patchJob(id, {
    job: { symptoms: ["not_cold", "weak_airflow"], symptomNote: "Cold in the morning, not cold enough after lunch.", conditionNote: "Light scratch on the left rear door.", faults: ["gas_leak", "expansion_valve", "filter"],
      diagnosis: "The expansion valve was leaking at its seal and could no longer control the gas flow. The cabin filter was also blocked with dust, which reduced the airflow.",
      recommendation: "Replace the expansion valve and the cabin filter.", works: ["leak_test", "valve_replace", "filter_replace", "coil_clean", "vacuum", "gas_service", "oil_service"],
      refrigerantType: "R134a", recoveredG: 265, chargedG: 430, oilType: "PAG 46", oilAddedMl: 20, conclusion: "Your aircond is cold again.",
      careAdvice: "Replace the cabin filter about once a year, or sooner if the airflow drops.\nRun the aircond for a few minutes every week.", nextCheckDate: new Date(now + 180 * DAY).toISOString().slice(0, 10) },
    readings: { before: { ventC: 13.2, ambientC: 34, lowPsi: 48, highPsi: 160, ...settings }, after: { ventC: 5.9, ambientC: 33.5, lowPsi: 33, highPsi: 210, ...settings } },
    inspection: { expansion_valve: { status: "action", note: "Leaking at the seal. Replaced." }, filter: { status: "action", note: "Blocked with dust. Replaced." }, evaporator: { status: "attention", note: "Light dust. Cleaned." },
      compressor: { status: "ok" }, condenser: { status: "ok" }, condenser_fan: { status: "ok" }, piping: { status: "ok" }, blower: { status: "ok" }, belt: { status: "ok" } },
    parts: { [valve]: { name: "Expansion valve", brand: "Demo brand", partNo: "EV-0000", grade: "oem", qty: 1, warrantyMonths: 6 }, [filter]: { name: "Cabin filter", grade: "aftermarket", qty: 1 } },
  });
  await addPhoto(meng, id, "component:filter", art.myvi.part_old);
  finish(id, now - DAY + 4 * 3600_000);

  // 3. Inspection only
  id = createJob(meng, { plate: cars.x70[1], mileage: 40110,
    vehicle: { make: "Proton", model: "X70", year: 2020, vin: "", powertrain: "petrol", refrigerant: "R134a" }, owner: { name: "陈先生 (Demo)", phone: "", lang: "zh" } }, now - 3 * DAY);
  await shoot(id, "x70", [...corners, "engine_before"]);
  patchJob(id, { job: { symptoms: ["noise"], faults: ["blower"], diagnosis: "鼓风机轴承磨损，风量开大时会发出响声。目前制冷正常。", recommendation: "建议更换鼓风机，暂时可以继续使用。", outcome: "inspection_only", conclusion: "鼓风机轴承磨损，建议更换" },
    readings: { before: { ventC: 6.8, ambientC: 32, lowPsi: 34, highPsi: 200, ...settings } }, inspection: { blower: { status: "action", note: "轴承磨损，有响声。" }, compressor: { status: "ok" }, condenser: { status: "ok" } } });
  finish(id, now - 3 * DAY + 3600_000);

  // 4 and 5. Cars in the workshop now
  id = createJob(meng, { plate: cars.city[1], mileage: 92400,
    vehicle: { make: "Honda", model: "City 1.5", year: 2017, vin: "", powertrain: "petrol", refrigerant: "R134a" }, owner: { name: "Kumar (Demo)", phone: "", lang: "ms" } }, now - 3 * 3600_000);
  await shoot(id, "city", [...corners, "engine_before"]);
  patchJob(id, { job: { symptoms: ["no_cooling"], faults: ["compressor"], diagnosis: "The compressor clutch no longer engages.", status: "repair" }, readings: { before: { ventC: 27.5, ambientC: 33, lowPsi: 85, highPsi: 90, ...settings } } });
  id = createJob(boss, { plate: cars.bmw[1], mileage: 110300,
    vehicle: { make: "BMW", model: "320i", year: 2015, vin: "", powertrain: "petrol", refrigerant: "R134a" }, owner: { name: "Daniel (Demo)", phone: "", lang: "en" } }, now - 3600_000);
  await shoot(id, "bmw", ["front", "rear"]);
  patchJob(id, { job: { symptoms: ["intermittent", "smell"] } });
  console.log("演示数据已建立。账号写在 scripts/seed.ts 开头。", getJob(id).job.number);
})();
