import { staffApi } from "@/lib/http";
import { updatePlate } from "@/lib/vehicles";
export const PATCH = staffApi(async ({ req, user, params }) => updatePlate(user.id, params.id, await req.json()));
