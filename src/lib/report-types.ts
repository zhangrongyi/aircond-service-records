import type { Lang } from "@/i18n";

export type ReadingData = {
  ambientC: number | null; ventC: number | null; lowPsi: number | null; highPsi: number | null;
  rpm: number | null; airMode: string; fanSpeed: string;
};
export type SnapPhoto = { id: string; w: number; h: number };
export type InspectionStatus = "ok" | "attention" | "action" | "unchecked";

/** Everything the customer can see. Nothing outside this type ever reaches the public page. */
export type Snapshot = {
  number: string;
  visitAt: number;
  completedAt: number; // warranty periods count from here
  outcome: "repaired" | "inspection_only";
  technician: string;
  ownerName: string;
  ownerLang: Lang;
  vehicle: {
    plate: string; make: string; model: string; year: number | null; vinTail: string;
    powertrain: string; refrigerant: string; mileage: number | null;
  };
  symptoms: string[]; symptomNote: string; conditionNote: string;
  faults: string[]; diagnosis: string; recommendation: string;
  works: string[]; workNote: string;
  gas: { type: string; recoveredG: number | null; chargedG: number | null; oilType: string; oilAddedMl: number | null };
  before: ReadingData | null; after: ReadingData | null;
  inspection: { component: string; status: InspectionStatus; note: string; photos: SnapPhoto[] }[];
  parts: {
    name: string; brand: string; partNo: string; grade: string; qty: number; warrantyMonths: number | null;
    oldPhotos: SnapPhoto[]; newPhotos: SnapPhoto[];
  }[];
  photos: Record<string, SnapPhoto[]>;
  photoExceptions: Record<string, string>;
  conclusion: string; careAdvice: string; nextCheckDate: string;
  history: { number: string; visitAt: number; mileage: number | null; faults: string[]; works: string[] }[];
  shop: { name: string; address: string; phone: string; whatsapp: string; warranty: Record<Lang, string> };
};
