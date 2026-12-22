import { expect, it } from "vitest";
import { dict, LANGS } from "@/i18n";
import * as C from "@/lib/catalog";
import { addMonths, dayStamp, normalisePhone, showPhone, showPlate } from "@/lib/format";

it("formats Malaysian phones and plates", () => {
  expect(["012-345 6789", "+60 12 345 6789", "60123456789", "123456789", "0060123456789"].map(normalisePhone)).toEqual(Array(5).fill("60123456789"));
  expect(normalisePhone("+65 9123 4567")).toBe("6591234567");
  expect(showPhone("60123456789")).toBe("+60 12-345 6789");
  expect([showPlate("WXY1234"), showPlate("W1234A")]).toEqual(["WXY 1234", "W 1234 A"]);
});
it("uses shop time for job numbers", () => expect(dayStamp(Date.parse("2026-12-21T17:00:00Z"))).toBe("20261222"));
it("adds months without overflowing", () => {
  expect(new Date(addMonths(Date.parse("2026-01-31T04:00:00Z"), 1)).toISOString()).toBe("2026-02-28T04:00:00.000Z");
});
it("has every text in all languages", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  for (const l of LANGS) expect(keys(dict(l))).toEqual(keys(dict("en")));
  for (const list of [C.SYMPTOMS, C.FAULTS, C.COMPONENTS, C.WORKS, C.GRADES]) for (const x of list) for (const l of LANGS) expect(x[l]).toBeTruthy();
});
