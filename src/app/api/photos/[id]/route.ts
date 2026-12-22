import { staffApi } from "@/lib/http";
import { photoResponse } from "@/lib/photo-response";
import { removePhoto } from "@/lib/photos";
export const GET = staffApi(({ req, params }) => photoResponse(req, params.id));
export const DELETE = staffApi(({ params }) => removePhoto(params.id));
