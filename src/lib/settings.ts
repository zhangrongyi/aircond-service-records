import { db, settings } from "@/db";
import type { Snapshot } from "./report-types";

export type Shop = Snapshot["shop"];
/** Neutral placeholders. The owner enters the real details in Settings. */
const DEFAULTS: Shop = {
  name: "Aircond Workshop",
  address: "",
  phone: "",
  whatsapp: "",
  warranty: { en: "", ms: "", zh: "" },
};
export function getShop(): Shop {
  const row = db().select().from(settings).all().find((r) => r.key === "shop");
  return row ? { ...DEFAULTS, ...JSON.parse(row.value) } : DEFAULTS;
}
export function saveShop(shop: Shop) {
  const value = JSON.stringify(shop);
  db().insert(settings).values({ key: "shop", value }).onConflictDoUpdate({ target: settings.key, set: { value } }).run();
}
