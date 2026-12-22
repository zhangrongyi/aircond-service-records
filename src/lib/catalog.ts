import type { Lang } from "@/i18n";

type Entry = { code: string } & Record<Lang, string>;
const e = (code: string, en: string, ms: string, zh: string): Entry => ({ code, en, ms, zh });

export const SYMPTOMS = [
  e("not_cold", "Not cold enough", "Kurang sejuk", "不够冷"),
  e("warm_in_traffic", "Warm in traffic", "Panas ketika jalan sesak", "塞车时变热"),
  e("no_cooling", "No cooling at all", "Langsung tidak sejuk", "完全不冷"),
  e("gas_low", "Gas keeps running low", "Gas selalu berkurang", "冷媒常常不够"),
  e("weak_airflow", "Weak airflow", "Angin lemah", "出风量小"),
  e("noise", "Unusual noise", "Bunyi luar biasa", "异响"),
  e("smell", "Bad smell", "Bau tidak menyenangkan", "异味"),
  e("water_leak", "Water leaking inside", "Air menitis di dalam kabin", "车内漏水"),
  e("electrical", "Electrical fault", "Masalah elektrik", "电路故障"),
  e("intermittent", "Cooling comes and goes", "Sejuk sekejap, panas sekejap", "时冷时热"),
  e("routine", "Routine check", "Pemeriksaan berkala", "例行检查"),
];

export const FAULTS = [
  e("gas_leak", "Refrigerant leak", "Kebocoran gas penyejuk", "冷媒泄漏"),
  e("gas_charge", "Wrong refrigerant amount", "Kuantiti gas tidak betul", "冷媒量不正确"),
  e("compressor", "Compressor fault", "Kerosakan pemampat (compressor)", "压缩机故障"),
  e("condenser", "Condenser blocked or damaged", "Kondenser tersumbat atau rosak", "冷凝器堵塞或损坏"),
  e("condenser_fan", "Condenser fan fault", "Kerosakan kipas kondenser", "冷凝风扇故障"),
  e("evaporator", "Cooling coil fault", "Kerosakan cooling coil", "蒸发器（cooling coil）故障"),
  e("expansion_valve", "Expansion valve fault", "Kerosakan injap pengembangan", "膨胀阀故障"),
  e("piping", "Hose or piping fault", "Kerosakan hos atau paip", "管路故障"),
  e("filter", "Cabin filter blocked", "Penapis kabin tersumbat", "冷气滤网堵塞"),
  e("blower", "Blower fault", "Kerosakan blower", "鼓风机故障"),
  e("sensor", "Sensor fault", "Kerosakan sensor", "传感器故障"),
  e("wiring", "Wiring or control fault", "Kerosakan pendawaian atau kawalan", "电路或控制故障"),
  e("contamination", "System contaminated", "Sistem tercemar", "系统内部污染"),
  e("no_fault", "No fault found", "Tiada kerosakan ditemui", "未发现故障"),
];

export const COMPONENTS = [
  e("compressor", "Compressor", "Pemampat (compressor)", "压缩机"),
  e("condenser", "Condenser", "Kondenser", "冷凝器"),
  e("condenser_fan", "Condenser fan", "Kipas kondenser", "冷凝风扇"),
  e("evaporator", "Cooling coil", "Cooling coil", "蒸发器（cooling coil）"),
  e("expansion_valve", "Expansion valve", "Injap pengembangan", "膨胀阀"),
  e("piping", "Hoses and joints", "Hos dan sambungan", "管路与接头"),
  e("filter", "Cabin filter", "Penapis kabin", "冷气滤网"),
  e("blower", "Blower", "Blower", "鼓风机"),
  e("sensor", "Sensors and wiring", "Sensor dan pendawaian", "传感器与电路"),
  e("belt", "Drive belt", "Tali sawat", "皮带"),
  e("hv_compressor", "High-voltage compressor", "Pemampat voltan tinggi", "高压压缩机"),
];

export const WORKS = [
  e("leak_test", "Leak test", "Ujian kebocoran", "检漏"),
  e("leak_repair", "Leak repair", "Baiki kebocoran", "维修漏点"),
  e("gas_service", "Refrigerant recovery and refill", "Pemulihan dan isian semula gas", "冷媒回收与加注"),
  e("vacuum", "System vacuum", "Vakum sistem", "系统抽真空"),
  e("flushing", "System flushing", "Flushing sistem", "系统清洗（flushing）"),
  e("compressor_repair", "Compressor repair", "Baiki pemampat", "维修压缩机"),
  e("compressor_replace", "Compressor replacement", "Ganti pemampat", "更换压缩机"),
  e("condenser_replace", "Condenser replacement", "Ganti kondenser", "更换冷凝器"),
  e("condenser_clean", "Condenser cleaning", "Cuci kondenser", "清洗冷凝器"),
  e("coil_replace", "Cooling coil replacement", "Ganti cooling coil", "更换蒸发器"),
  e("coil_clean", "Cooling coil cleaning", "Cuci cooling coil", "清洗蒸发器"),
  e("valve_replace", "Expansion valve replacement", "Ganti injap pengembangan", "更换膨胀阀"),
  e("piping_repair", "Hose or piping repair", "Baiki hos atau paip", "维修管路"),
  e("fan_repair", "Fan or blower repair", "Baiki kipas atau blower", "维修风扇或鼓风机"),
  e("filter_replace", "Cabin filter replacement", "Ganti penapis kabin", "更换冷气滤网"),
  e("electrical_repair", "Electrical repair", "Baiki elektrik", "维修电路"),
  e("oil_service", "Compressor oil service", "Servis minyak pemampat", "补充或更换冷冻油"),
];

export const POWERTRAINS = [
  e("petrol", "Petrol", "Petrol", "汽油"),
  e("diesel", "Diesel", "Diesel", "柴油"),
  e("hybrid", "Hybrid", "Hibrid", "混动"),
  e("ev", "Electric", "Elektrik", "纯电"),
];
export const GRADES = [
  e("original", "Genuine", "Tulen", "原厂件"),
  e("oem", "OEM", "OEM", "OEM 件"),
  e("aftermarket", "Aftermarket", "Aftermarket", "副厂件"),
  e("reconditioned", "Reconditioned", "Dibaik pulih (recon)", "翻新件"),
];
export const AIR_MODES = [
  e("recirculate", "Recirculate", "Edar semula", "内循环"),
  e("fresh", "Fresh air", "Udara luar", "外循环"),
];
export const FAN_SPEEDS = [
  e("low", "Low", "Rendah", "低"),
  e("medium", "Medium", "Sederhana", "中"),
  e("high", "High", "Tinggi", "高"),
];
export const REFRIGERANTS = ["R134a", "R1234yf", "R12", "R744"];
export const MAKES = [
  "Perodua", "Proton", "Honda", "Toyota", "Nissan", "Mazda", "Mitsubishi", "Suzuki", "Subaru", "Lexus", "Isuzu",
  "Hyundai", "Kia", "BMW", "Mercedes-Benz", "Audi", "Volkswagen", "Volvo", "MINI", "Porsche", "Ferrari",
  "Peugeot", "Land Rover", "Ford", "BYD", "Chery", "Tesla",
];

export const CORNER_SLOTS = ["front", "rear", "left", "right"] as const;
export const REQUIRED_SLOTS = [...CORNER_SLOTS, "engine_before", "engine_after"] as const;
export type RequiredSlot = (typeof REQUIRED_SLOTS)[number];

/** Codes that describe the job, not a defect; seeing them twice is not a recurring fault. */
export const NON_FAULTS = ["no_fault"];

export const label = (list: Entry[], code: string, lang: Lang) => list.find((x) => x.code === code)?.[lang] ?? code;
export const codes = (list: Entry[]) => list.map((x) => x.code);
export const componentsFor = (powertrain: string) =>
  COMPONENTS.filter((c) => c.code !== "hv_compressor" || powertrain === "hybrid" || powertrain === "ev");

/** Any slot name the photo endpoint accepts. */
export function isValidSlot(slot: string) {
  if ((REQUIRED_SLOTS as readonly string[]).includes(slot) || slot === "condition" || slot === "work") return true;
  const [kind, ref] = slot.split(":");
  if (kind === "component") return codes(COMPONENTS).includes(ref);
  return (kind === "part_old" || kind === "part_new") && /^[0-9a-f-]{36}$/.test(ref ?? "");
}
