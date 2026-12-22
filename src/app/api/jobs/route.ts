import { staffApi } from "@/lib/http";
import { createJob } from "@/lib/jobs";
export const POST = staffApi(async ({ req, user }) => ({ id: createJob(user.id, await req.json()) }));
