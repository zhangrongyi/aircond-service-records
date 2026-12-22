"use client";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { api, errorCode } from "@/lib/api";
import { useT } from "./lang";
import { Lightbox } from "./lightbox";

export type Photo = { id: string; slot: string; w: number; h: number };

/** Shrinks the photo on the phone first: a 6 MB shot becomes about 500 KB, so workshop Wi-Fi can keep up. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k); canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return (await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.86))) ?? file;
  } catch { return file; } // the server has the final say on unreadable files
}

export type PhotoStore = { photos: Photo[]; onAdd: (p: Photo, single: boolean) => void; onRemove: (id: string) => Promise<boolean>; jobId: string };

function useUpload({ jobId, onAdd }: PhotoStore, slot: string, single: boolean) {
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState("");
  const failed = useRef<File[]>([]);
  async function send(files: File[]) {
    setError(""); failed.current = [];
    for (const file of files) {
      setBusy((n) => n + 1);
      try {
        const body = new FormData();
        body.set("slot", slot);
        body.set("file", await shrink(file), "photo.jpg");
        onAdd(await api<Photo>(`/api/jobs/${jobId}/photos`, "POST", body), single);
      } catch (e) { failed.current.push(file); setError(errorCode(e)); }
      finally { setBusy((n) => n - 1); }
    }
  }
  return { busy: busy > 0, error, send, retry: () => send(failed.current) };
}

const picked = (e: React.ChangeEvent<HTMLInputElement>, onFiles: (f: File[]) => void) => {
  const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) onFiles(f);
};
const FOCUS = "has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand";

/** Opens the camera on a phone. A computer ignores "capture" and shows its file picker. */
function CameraInput({ name, onFiles }: { name: string; onFiles: (f: File[]) => void }) {
  const t = useT();
  return <input type="file" accept="image/*" capture="environment" className="sr-only" aria-label={`${t.photo.take}: ${name}`} onChange={(e) => picked(e, onFiles)} />;
}
/** Phones only: pick a photo that was already taken. */
function GalleryButton({ name, onFiles, multiple, showText }: { name: string; onFiles: (f: File[]) => void; multiple?: boolean; showText?: boolean }) {
  const t = useT();
  return (
    <label title={t.photo.gallery} className={`btn btn-line hidden whitespace-nowrap px-3 pointer-coarse:inline-flex ${showText ? "flex-1" : ""} ${FOCUS}`}>
      <ImagePlus size={20} aria-hidden />{showText && t.photo.gallery}
      <input type="file" accept="image/*" multiple={multiple} className="sr-only" aria-label={`${t.photo.gallery}: ${name}`} onChange={(e) => picked(e, onFiles)} />
    </label>
  );
}

function UploadError({ code, retry }: { code: string; retry: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="mt-2 text-bad">
      <p className="font-medium">{t.photo.failed}. {t.errors[code] ?? t.errors.unknown}</p>
      {code !== "photo_type" && <button type="button" className="btn btn-line mt-2" onClick={retry}>{t.common.retry}</button>}
    </div>
  );
}

/** One required angle. If it really can't be taken, a reason is recorded instead. */
export function PhotoSlot({ store, slot, name, exception, onException }: {
  store: PhotoStore; slot: string; name: string; exception: string; onException: (v: string) => void;
}) {
  const t = useT();
  const up = useUpload(store, slot, true);
  const [skip, setSkip] = useState(!!exception);
  const [open, setOpen] = useState(false);
  const photo = store.photos.find((p) => p.slot === slot);
  const one = (f: File[]) => void up.send(f.slice(0, 1));
  return (
    <div>
      <p className="mb-1.5 font-semibold">{name}</p>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-wash">
        {photo
          ? <button type="button" className="size-full" onClick={() => setOpen(true)} aria-label={`${t.photo.view}: ${name}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${photo.id}?size=thumb`} alt={name} className="size-full object-cover" /></button>
          : <label className={`flex size-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-field font-semibold text-brand hover:bg-tint ${FOCUS}`}>
              <Camera size={34} strokeWidth={1.75} aria-hidden />{t.photo.take}<CameraInput name={name} onFiles={one} /></label>}
        {photo && <button type="button" className="absolute right-2 top-2 inline-flex size-11 items-center justify-center rounded-xl bg-white text-bad shadow-sm" aria-label={`${t.common.remove}: ${name}`} title={t.common.remove}
          onClick={() => void store.onRemove(photo.id)}><Trash2 size={20} aria-hidden /></button>}
        {up.busy && <div role="status" className="absolute inset-0 flex items-center justify-center bg-white/85 font-semibold">{t.photo.uploading}</div>}
      </div>
      <div className="mt-2 flex gap-2">
        {photo && <label className={`btn btn-line flex-1 whitespace-nowrap px-3 ${FOCUS}`}>{t.photo.replace}<CameraInput name={name} onFiles={one} /></label>}
        <GalleryButton name={name} onFiles={one} showText={!photo} />
      </div>
      {up.error && <UploadError code={up.error} retry={up.retry} />}
      {!photo && (skip ? (
        <div className="mt-2">
          <label className="label" htmlFor={`skip-${slot}`}>{t.photo.reason}</label>
          <input id={`skip-${slot}`} className="input" value={exception} maxLength={200} onChange={(e) => onException(e.target.value)} />
          <p className="hint mt-1">{t.photo.reasonHint}</p>
        </div>
      ) : <button type="button" className="mt-1 min-h-11 text-left font-medium text-brand underline underline-offset-4" onClick={() => setSkip(true)}>{t.photo.cannot}</button>)}
      {photo && open && <Lightbox items={[{ id: photo.id, w: photo.w, h: photo.h, caption: name }]} index={0} base="/api/photos" onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Any number of photos for a component, part, damage or work step. */
export function PhotoStrip({ store, slot, name }: { store: PhotoStore; slot: string; name: string }) {
  const t = useT();
  const up = useUpload(store, slot, false);
  const [open, setOpen] = useState<number | null>(null);
  const mine = store.photos.filter((p) => p.slot === slot);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {mine.map((p, i) => (
          <div key={p.id} className="relative">
            <button type="button" className="block size-22 overflow-hidden rounded-xl" onClick={() => setOpen(i)} aria-label={`${t.photo.view}: ${name} ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/photos/${p.id}?size=thumb`} alt="" className="size-full object-cover" /></button>
          </div>
        ))}
        <label title={t.photo.take} className={`btn btn-line whitespace-nowrap px-3 ${FOCUS}`}><Camera size={20} aria-hidden />{mine.length === 0 && <span>{t.photo.add}</span>}<CameraInput name={name} onFiles={up.send} /></label>
        <GalleryButton name={name} onFiles={up.send} multiple />
        {up.busy && <span role="status" className="font-medium text-muted">{t.photo.uploading}</span>}
      </div>
      {up.error && <UploadError code={up.error} retry={up.retry} />}
      {open !== null && mine[open] && (
        <Lightbox items={mine.map((p) => ({ id: p.id, w: p.w, h: p.h, caption: name }))} index={open} base="/api/photos" onClose={() => setOpen(null)}
          onDelete={async (id) => { if (await store.onRemove(id)) setOpen(null); }} />
      )}
    </div>
  );
}
