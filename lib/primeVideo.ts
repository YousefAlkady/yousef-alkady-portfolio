import { enqueue } from "./loadQueue";

// iPhone Safari ignores a `preload` change and never decodes a video that hasn't played, so a scrubbed clip stays blank.
// load() starts the download; a muted play-then-pause (allowed without a tap for muted inline video) unlocks seeking.
// The host answers Range requests with the whole file (200, not 206), so a streamed clip can't seek to frames it hasn't
// buffered and scrubbing skips. Each clip is small, so fetch it whole (one retry) and play it from memory, where every seek is instant.
export function primeVideo(v: HTMLVideoElement, prio: number) {
  const unlock = () => v.play()?.then(() => v.pause()).catch(() => {});
  const src = v.currentSrc || v.src;
  if (!src || src.startsWith("blob:")) return;
  const get = () => fetch(src).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))));
  enqueue(prio, () =>
    get().catch(get).then(
      (b) => { v.preload = "auto"; v.src = URL.createObjectURL(b); unlock(); },
      () => { v.preload = "auto"; v.load(); unlock(); }, // fall back to streaming
    ),
  );
}
