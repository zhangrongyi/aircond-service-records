import { notFound } from "@/lib/errors";
import { publicApi } from "@/lib/http";
import { photoResponse } from "@/lib/photo-response";
import { reportByToken, snapshotPhotoIds } from "@/lib/report";
export const GET = publicApi(({ req, params }) => {
  const report = reportByToken(params.token);
  if (!report || !snapshotPhotoIds(report.snapshot).has(params.id)) throw notFound();
  return photoResponse(req, params.id);
});
