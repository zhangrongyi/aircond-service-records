import { readPhoto } from "./photos";
export async function photoResponse(req: Request, id: string) {
  const body = await readPhoto(id, new URL(req.url).searchParams.get("size") === "thumb" ? "thumb" : "full");
  return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600" } });
}
