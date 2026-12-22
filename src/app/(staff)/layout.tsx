import { StaffShell } from "@/components/staff-shell";
import { requireUser } from "@/lib/http";
import { getShop } from "@/lib/settings";

export const dynamic = "force-dynamic";
export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <StaffShell name={user.name} shop={getShop().name} owner={user.role === "owner"}>{children}</StaffShell>;
}
