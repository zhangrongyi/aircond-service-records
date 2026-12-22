import { z } from "zod";
import { staffApi } from "@/lib/http";
import { createUser } from "@/lib/users";
const input = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9._-]{3,30}$/), name: z.string().trim().min(1).max(60),
  password: z.string().max(200), role: z.enum(["owner", "technician"]),
});
export const POST = staffApi(async ({ req, user }) => ({ id: createUser(user.id, input.parse(await req.json())) }), "owner");
