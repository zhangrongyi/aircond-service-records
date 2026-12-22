import { staffApi } from "@/lib/http";
import { createLink, revokeLink } from "@/lib/report";
export const POST = staffApi(({ user, params }) => createLink(user.id, params.id), "owner");
export const DELETE = staffApi(({ user, params }) => revokeLink(user.id, params.id), "owner");
