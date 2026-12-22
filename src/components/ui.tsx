import { AlertTriangle, Check, Minus, Wrench } from "lucide-react";
import type { Dict } from "@/i18n";
import { showPlate } from "@/lib/format";
import type { InspectionStatus } from "@/lib/report-types";

export const Plate = ({ value, className = "" }: { value: string; className?: string }) => <span translate="no" className={`plate ${className}`}>{showPlate(value)}</span>;

const ICONS = { ok: Check, attention: AlertTriangle, action: Wrench, unchecked: Minus };
export function InspectionTag({ status, t }: { status: InspectionStatus; t: Dict }) {
  const Icon = ICONS[status];
  return <span className={`tag tag-${status}`}><Icon size={16} strokeWidth={2.5} aria-hidden />{t.inspection[status]}</span>;
}
export const StatusTag = ({ status, t }: { status: keyof Dict["status"]; t: Dict }) =>
  <span className={`tag ${status === "done" ? "tag-ok" : status === "intake" ? "tag-unchecked" : "tag-brand"}`}>{t.status[status]}</span>;
