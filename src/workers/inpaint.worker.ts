/// <reference lib="webworker" />
import { dilateMask, inpaintRegion } from "@/lib/inpaint-engine";

export type InpaintWorkerRequest = {
  id: number;
  width: number;
  height: number;
  imageBuffer: ArrayBuffer;
  maskBuffer: ArrayBuffer;
  radius: number;
  dilatePx: number;
};

export type InpaintWorkerResponse =
  | { type: "progress"; id: number; percent: number }
  | { type: "done"; id: number; imageBuffer: ArrayBuffer; elapsedMs: number }
  | { type: "error"; id: number; message: string };

self.addEventListener("message", (event: MessageEvent<InpaintWorkerRequest>) => {
  const { id, width, height, imageBuffer, maskBuffer, radius, dilatePx } = event.data;
  try {
    const start = performance.now();
    const src = new Uint8ClampedArray(imageBuffer);
    const rawMask = new Uint8Array(maskBuffer);
    const expanded = dilatePx > 0 ? dilateMask(rawMask, width, height, dilatePx) : rawMask;

    const result = inpaintRegion(src, expanded, width, height, {
      radius,
      onProgress(percent) {
        self.postMessage({ type: "progress", id, percent } satisfies InpaintWorkerResponse);
      },
    });

    const elapsedMs = Math.round(performance.now() - start);
    const outBuffer = result.buffer.slice(
      result.byteOffset,
      result.byteOffset + result.byteLength
    ) as ArrayBuffer;

    self.postMessage(
      { type: "done", id, imageBuffer: outBuffer, elapsedMs } satisfies InpaintWorkerResponse,
      [outBuffer]
    );
  } catch (err) {
    self.postMessage({
      type: "error",
      id,
      message: err instanceof Error ? err.message : "Inpainting failed",
    } satisfies InpaintWorkerResponse);
  }
});
