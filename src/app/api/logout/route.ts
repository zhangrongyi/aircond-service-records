import { cookies } from "next/headers";
import { logout, SESSION_COOKIE } from "@/lib/auth";
import { staffApi } from "@/lib/http";

export const POST = staffApi(async () => {
  const jar = await cookies();
  logout(jar.get(SESSION_COOKIE)!.value);
  jar.delete(SESSION_COOKIE);
});
