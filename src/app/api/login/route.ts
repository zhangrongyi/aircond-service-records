import { NextResponse } from "next/server";
import { z } from "zod";
import { login, SESSION_COOKIE, SESSION_MS } from "@/lib/auth";
import { publicApi } from "@/lib/http";

export const POST = publicApi(async ({ req }) => {
  const { username, password } = z.object({ username: z.string().max(80), password: z.string().max(200) }).parse(await req.json());
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, login(username, password), {
    httpOnly: true, sameSite: "lax", path: "/", maxAge: SESSION_MS / 1000,
    secure: (req.headers.get("x-forwarded-proto") ?? new URL(req.url).protocol).startsWith("https"),
  });
  return res;
});
