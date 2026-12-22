import { staffApi } from "@/lib/http";
import { changeOwner } from "@/lib/jobs";
export const POST = staffApi(async ({ req, params }) => changeOwner(params.id, await req.json()));
