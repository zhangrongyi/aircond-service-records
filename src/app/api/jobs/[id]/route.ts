import { staffApi } from "@/lib/http";
import { deleteJob, patchJob } from "@/lib/jobs";
export const PATCH = staffApi(async ({ req, params }) => patchJob(params.id, await req.json()));
export const DELETE = staffApi(({ user, params }) => deleteJob(user.id, params.id), "owner");
