import { AppError } from "@/lib/errors";
import { staffApi } from "@/lib/http";
import { addPhoto, MAX_BYTES } from "@/lib/photos";
export const POST = staffApi(async ({ req, user, params }) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 10_000) throw new AppError("photo_size", 413);
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof Blob)) throw new AppError("invalid");
  return addPhoto(user.id, params.id, String(form.get("slot")), Buffer.from(await file.arrayBuffer()));
});
