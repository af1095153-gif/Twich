/**
 * Browser-only animated GIF decoder/encoder using lazy dynamic imports of
 * gifuct-js and gifenc so routes that do not process GIFs never ship them.
 */

export interface DecodedGifFrame {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

export interface GifEncodeOptions {
  targetWidth: number;
  targetHeight: number;
  /** Keep every Nth frame or cap target FPS. */
  fpsScale?: number; // 0.25 .. 1.0
  /** Palette size: 32..256 colors. */
  maxColors?: number;
  pixelArt?: boolean;
  /** Optional square crop box in source canvas coordinates. */
  crop?: { sx: number; sy: number; sw: number; sh: number };
}

export interface GifEncodeResult {
  blob: Blob;
  url: string;
  frameCount: number;
  bytes: number;
}

export async function decodeGifToFrames(arrayBuffer: ArrayBuffer): Promise<{
  width: number;
  height: number;
  frames: DecodedGifFrame[];
}> {
  const { parseGIF, decompressFrames } = await import("gifuct-js");
  const gif = parseGIF(arrayBuffer);
  const rawFrames = decompressFrames(gif, true);
  if (!rawFrames.length) {
    throw new Error("GIF contains no readable frames.");
  }

  const width = gif.lsd.width;
  const height = gif.lsd.height;

  const comp = document.createElement("canvas");
  comp.width = width;
  comp.height = height;
  const compCtx = comp.getContext("2d", { willReadFrequently: true })!;

  const patch = document.createElement("canvas");
  const patchCtx = patch.getContext("2d")!;

  const output: DecodedGifFrame[] = [];
  let prevImageData: ImageData | null = null;

  for (const frame of rawFrames) {
    const { dims, disposalType, delay } = frame;
    if (disposalType === 3) {
      prevImageData = compCtx.getImageData(0, 0, width, height);
    }

    patch.width = dims.width;
    patch.height = dims.height;
    const imgData = patchCtx.createImageData(dims.width, dims.height);
    imgData.data.set(frame.patch);
    patchCtx.putImageData(imgData, 0, 0);

    compCtx.drawImage(patch, dims.left, dims.top);

    const snap = document.createElement("canvas");
    snap.width = width;
    snap.height = height;
    snap.getContext("2d")!.drawImage(comp, 0, 0);

    output.push({
      canvas: snap,
      delayMs: Math.max(20, delay || 80),
    });

    if (disposalType === 2) {
      compCtx.clearRect(dims.left, dims.top, dims.width, dims.height);
    } else if (disposalType === 3 && prevImageData) {
      compCtx.putImageData(prevImageData, 0, 0);
    }
  }

  return { width, height, frames: output };
}

export async function encodeFramesToGif(
  frames: DecodedGifFrame[],
  opts: GifEncodeOptions
): Promise<GifEncodeResult> {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");

  const fpsScale = Math.max(0.2, Math.min(1, opts.fpsScale ?? 1));
  const maxColors = Math.max(16, Math.min(256, Math.round(opts.maxColors ?? 128)));

  // Pick frames evenly according to fpsScale while preserving total animation duration
  const totalFrames = frames.length;
  const keepCount = Math.max(1, Math.round(totalFrames * fpsScale));
  const chosen: DecodedGifFrame[] = [];
  for (let i = 0; i < keepCount; i++) {
    const idx = Math.min(totalFrames - 1, Math.floor((i * totalFrames) / keepCount));
    chosen.push(frames[idx]);
  }
  const origDuration = frames.reduce((sum, f) => sum + f.delayMs, 0);
  const perFrameDelay = Math.max(20, Math.round(origDuration / chosen.length));

  const work = document.createElement("canvas");
  work.width = opts.targetWidth;
  work.height = opts.targetHeight;
  const ctx = work.getContext("2d", { willReadFrequently: true })!;

  const gif = GIFEncoder();

  for (let i = 0; i < chosen.length; i++) {
    const f = chosen[i];
    ctx.clearRect(0, 0, opts.targetWidth, opts.targetHeight);
    ctx.imageSmoothingEnabled = !opts.pixelArt;
    ctx.imageSmoothingQuality = opts.pixelArt ? "low" : "high";

    if (opts.crop) {
      const { sx, sy, sw, sh } = opts.crop;
      ctx.drawImage(
        f.canvas,
        sx,
        sy,
        sw,
        sh,
        0,
        0,
        opts.targetWidth,
        opts.targetHeight
      );
    } else {
      ctx.drawImage(f.canvas, 0, 0, opts.targetWidth, opts.targetHeight);
    }

    const rgba = ctx.getImageData(0, 0, opts.targetWidth, opts.targetHeight).data;

    // Detect if frame has real transparency
    let hasAlpha = false;
    for (let p = 3; p < rgba.length; p += 16) {
      if (rgba[p] < 128) {
        hasAlpha = true;
        break;
      }
    }

    const palette = quantize(rgba, maxColors, {
      format: hasAlpha ? "rgba4444" : "rgb565",
      oneBitAlpha: hasAlpha,
    });
    const index = applyPalette(rgba, palette, hasAlpha ? "rgba4444" : "rgb565");

    let transparentIndex = -1;
    if (hasAlpha) {
      transparentIndex = palette.findIndex((c: number[]) => (c[3] ?? 255) < 128);
    }

    gif.writeFrame(index, opts.targetWidth, opts.targetHeight, {
      palette,
      delay: perFrameDelay,
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      dispose: hasAlpha ? 2 : 1,
    });
  }

  gif.finish();
  const bytesView = gif.bytes();
  const copy = new Uint8Array(bytesView.byteLength);
  copy.set(bytesView);
  const blob = new Blob([copy.buffer], { type: "image/gif" });
  const url = URL.createObjectURL(blob);

  return {
    blob,
    url,
    frameCount: chosen.length,
    bytes: blob.size,
  };
}
