import { staffApi } from "@/lib/http";
import { publish } from "@/lib/report";
export const POST = staffApi(({ user, params }) => ({ version: publish(user.id, params.id) }));
