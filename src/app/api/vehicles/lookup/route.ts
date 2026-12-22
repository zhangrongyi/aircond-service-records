import { staffApi } from "@/lib/http";
import { lookupPlate } from "@/lib/jobs";
export const GET = staffApi(({ req }) => lookupPlate(new URL(req.url).searchParams.get("plate") ?? ""));
