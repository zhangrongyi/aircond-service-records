import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import os from "node:os";
import { ZodError } from "zod";
import { isLang, type Lang } from "@/i18n";
import { SESSION_COOKIE, userForToken, type User } from "./auth";
import { AppError } from "./errors";

export const LANG_COOKIE = "ka_lang";

export async function currentUser() {
  return userForToken((await cookies()).get(SESSION_COOKIE)?.value);
}
export async function requireUser(role?: "owner"): Promise<User> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (role && user.role !== role) redirect("/");
  return user;
}
export async function staffLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
}

/** True when the request comes from a page of this site. Stops other sites from acting with a signed-in browser. */
function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try { return !!origin && new URL(origin).host === host; } catch { return false; }
}

function failure(err: unknown) {
  if (err instanceof AppError) return NextResponse.json({ error: err.code, detail: err.detail }, { status: err.status });
  if (err instanceof ZodError || err instanceof SyntaxError) return NextResponse.json({ error: "invalid" }, { status: 400 });
  console.error(err);
  return NextResponse.json({ error: "unknown" }, { status: 500 });
}

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (a: { req: Request; user: User; params: Record<string, string> }) => unknown;

/** Every staff endpoint goes through here: sign-in, role and origin are checked before any work is done. */
export const staffApi = (fn: Handler, role?: "owner") => async (req: Request, ctx: Ctx) => {
  try {
    if (req.method !== "GET" && !sameOrigin(req)) throw new AppError("forbidden", 403);
    const user = await currentUser();
    if (!user) throw new AppError("unauthorised", 401);
    if (role && user.role !== role) throw new AppError("forbidden", 403);
    const out = await fn({ req, user, params: await ctx.params });
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
  } catch (err) { return failure(err); }
};
export const publicApi = (fn: (a: { req: Request; params: Record<string, string> }) => unknown) => async (req: Request, ctx: Ctx) => {
  try {
    if (req.method !== "GET" && !sameOrigin(req)) throw new AppError("forbidden", 403);
    const out = await fn({ req, params: await ctx.params });
    return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
  } catch (err) { return failure(err); }
};

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)|\.local$/;

/** Address used in customer links. On the test computer "localhost" is replaced by its Wi-Fi address,
 *  except in a container, where the only address we can see is unreachable from outside. */
export async function publicBase() {
  const set = process.env.PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  if (set) return { url: set, lanOnly: PRIVATE.test(new URL(set).hostname) };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const u = new URL(`${h.get("x-forwarded-proto") ?? "http"}://${host}`);
  if (!process.env.IN_CONTAINER && /^(localhost|127\.0\.0\.1)$/.test(u.hostname)) {
    const lan = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal && PRIVATE.test(i.address));
    if (lan) u.hostname = lan.address;
  }
  return { url: u.origin, lanOnly: PRIVATE.test(u.hostname) };
}
