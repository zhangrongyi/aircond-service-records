import { z } from "zod";
import { staffApi } from "@/lib/http";
import { updateUser } from "@/lib/users";
const input = z.object({ active: z.boolean(), password: z.string().max(200), role: z.enum(["owner", "technician"]) }).partial();
export const PATCH = staffApi(async ({ req, user, params }) => updateUser(user.id, params.id, input.parse(await req.json())), "owner");
