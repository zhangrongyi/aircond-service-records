import { z } from "zod";
import { audit } from "@/lib/audit";
import { normalisePhone } from "@/lib/format";
import { staffApi } from "@/lib/http";
import { saveShop } from "@/lib/settings";
const t = (n: number) => z.string().trim().max(n);
const input = z.object({
  name: t(80).min(1), address: t(300), phone: t(30).transform(normalisePhone), whatsapp: t(30).transform(normalisePhone),
  warranty: z.object({ en: t(2000), ms: t(2000), zh: t(2000) }),
});
export const PUT = staffApi(async ({ req, user }) => { saveShop(input.parse(await req.json())); audit(user.id, "settings_update"); }, "owner");
