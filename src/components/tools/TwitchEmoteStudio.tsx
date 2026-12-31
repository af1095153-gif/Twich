"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { detectWhiteFringe, findAlphaBoundingBox, formatBytes } from "@/lib/image-metrics";
import type { DecodedGifFrame } from "@/lib/gif-pipeline";

type PackMode = "emote" | "badge";

interface SizeAsset {
  size: number;
  url: string;
  blob: Blob;
  name: string;
}

const MODE_SIZES: Record<PackMode, number[]> = {
  emote: [112, 56, 28],
  badge: [72, 36, 18],
};

function stripOuterWhiteFringe(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const w = canvas.width;
  const h = canvas.height;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      const a = d[i + 3];
      if (a < 20) continue;
      const touchesAlpha =
        d[((y - 1) * w + x) * 4 + 3] < 24 ||
        d[((y + 1) * w + x) * 4 + 3] < 24 ||
        d[(y * w + (x - 1)) * 4 + 3] < 24 ||
        d[(y * w + (x + 1)) * 4 + 3] < 24;
      if (!touchesAlpha) continue;
      const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      const sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
      if (lum > 185 && sat < 45) {
        d[i + 3] = 0;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

export function TwitchEmoteStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const srcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gifFramesRef = useRef<DecodedGifFrame[] | null>(null);
  const urlsRef = useRef<string[]>([]);

  const [mode, setMode] = useState<PackMode>("emote");
  const [pixelArt, setPixelArt] = useState(false);
  const [sharpen, setSharpen] = useState(true);
  const [defringe, setDefringe] = useState(false);
  const [isGif, setIsGif] = useState(false);
  const [hasMedia, setHasMedia] = useState(false);
  const [baseName, setBaseName] = useState("emote");
  const [assets, setAssets] = useState<SizeAsset[]>([]);
  const [fringePct, setFringePct] = useState(0);
  const [hasFringe, setHasFringe] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [status, setStatus] = useState("Upload a square PNG/GIF or load a sample asset to generate 3 Twitch sizes.");

  const revokeOld = () => {
    for (const u of urlsRef.current) URL.revokeObjectURL(u);
    urlsRef.current = [];
  };

  useEffect(() => {
    return () => revokeOld();
  }, []);

  const buildPack = useCallback(async () => {
    const src = srcCanvasRef.current;
    if (!src || !hasMedia) return;
    setProcessing(true);

    try {
      // Work from tightly square-framed crop
      const sCtx = src.getContext("2d", { willReadFrequently: true })!;
      const bbox = findAlphaBoundingBox(sCtx.getImageData(0, 0, src.width, src.height).data, src.width, src.height, 10);
      const side = Math.max(bbox.width, bbox.height);
      const sx = bbox.x + bbox.width / 2 - side / 2;
      const sy = bbox.y + bbox.height / 2 - side / 2;

      const square = document.createElement("canvas");
      square.width = Math.max(112, Math.min(512, side));
      square.height = square.width;
      const sqCtx = square.getContext("2d", { willReadFrequently: true })!;
      sqCtx.imageSmoothingEnabled = !pixelArt;
      sqCtx.drawImage(src, sx, sy, side, side, 0, 0, square.width, square.height);

      const fringeBefore = detectWhiteFringe(
        sqCtx.getImageData(0, 0, square.width, square.height).data,
        square.width,
        square.height
      );
      setHasFringe(fringeBefore.hasWhiteFringe);
      setFringePct(fringeBefore.fringePercent);

      const sizes = MODE_SIZES[mode];
      const built: SizeAsset[] = [];
      revokeOld();

      if (isGif && gifFramesRef.current && gifFramesRef.current.length > 0) {
        const { encodeFramesToGif } = await import("@/lib/gif-pipeline");
        for (const sz of sizes) {
          const enc = await encodeFramesToGif(gifFramesRef.current, {
            targetWidth: sz,
            targetHeight: sz,
            fpsScale: 1,
            maxColors: sz >= 72 ? 128 : 96,
            pixelArt,
            crop: { sx, sy, sw: side, sh: side },
          });
          urlsRef.current.push(enc.url);
          built.push({
            size: sz,
            url: enc.url,
            blob: enc.blob,
            name: `${baseName}_${sz}.gif`,
          });
        }
      } else {
        let picaInst: { resize: (a: HTMLCanvasElement, b: HTMLCanvasElement, o?: Record<string, unknown>) => Promise<HTMLCanvasElement> } | null = null;
        if (!pixelArt) {
          const PicaMod = await import("pica");
          picaInst = PicaMod.default({ features: ["js", "wasm"] });
        }

        for (const sz of sizes) {
          const out = document.createElement("canvas");
          out.width = sz;
          out.height = sz;
          if (pixelArt || !picaInst) {
            const oCtx = out.getContext("2d")!;
            oCtx.imageSmoothingEnabled = false;
            oCtx.drawImage(square, 0, 0, sz, sz);
          } else {
            await picaInst.resize(square, out, {
              quality: 3,
              alpha: true,
              unsharpAmount: sharpen && sz <= 56 ? 90 : 0,
              unsharpRadius: 0.6,
              unsharpThreshold: 2,
            });
          }

          if (defringe) {
            stripOuterWhiteFringe(out);
          }

          const blob = await new Promise<Blob>((resolve, reject) =>
            out.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG encode failed"))), "image/png")
          );
          const url = URL.createObjectURL(blob);
          urlsRef.current.push(url);
          built.push({
            size: sz,
            url,
            blob,
            name: `${baseName}_${sz}.png`,
          });
        }
      }

      setAssets(built);
      setStatus(
        `Built ${sizes.join("px / ")}px ${isGif ? "animated GIF" : pixelArt ? "nearest-neighbor PNG" : "Lanczos3 PNG"} pack.`
      );
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Resize failed.");
    } finally {
      setProcessing(false);
    }
  }, [hasMedia, mode, pixelArt, sharpen, defringe, isGif, baseName]);

  useEffect(() => {
    if (!hasMedia) return;
    const t = setTimeout(() => {
      void buildPack();
    }, 180);
    return () => clearTimeout(t);
  }, [hasMedia, buildPack]);

  const loadStatic = (url: string, name: string, revoke?: () => void) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")!.drawImage(img, 0, 0);
      srcCanvasRef.current = c;
      gifFramesRef.current = null;
      setBaseName(name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_") || "emote");
      setIsGif(false);
      setHasMedia(true);
      revoke?.();
    };
    img.onerror = () => {
      setStatus("Could not decode image.");
      revoke?.();
    };
    img.src = url;
  };

  const loadGif = async (buf: ArrayBuffer, name: string) => {
    setProcessing(true);
    setStatus("Decoding animated GIF…");
    try {
      const { decodeGifToFrames } = await import("@/lib/gif-pipeline");
      const decoded = await decodeGifToFrames(buf);
      gifFramesRef.current = decoded.frames;
      srcCanvasRef.current = decoded.frames[0].canvas;
      setBaseName(name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_") || "emote");
      setIsGif(true);
      setHasMedia(true);
    } catch (err) {
      setProcessing(false);
      setStatus(err instanceof Error ? err.message : "Failed to parse GIF.");
    }
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) {
      await loadGif(await file.arrayBuffer(), file.name);
      return;
    }
    const url = URL.createObjectURL(file);
    loadStatic(url, file.name, () => URL.revokeObjectURL(url));
  };

  const handleExportZip = async () => {
    if (!assets.length) return;
    setZipBusy(true);
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      for (const a of assets) {
        zip.file(a.name, a.blob);
      }
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${baseName}_twitch_${mode}_pack.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(`Downloaded ${baseName}_twitch_${mode}_pack.zip (${formatBytes(zipBlob.size)}).`);
    } finally {
      setZipBusy(false);
    }
  };

  const smallestAsset = assets[assets.length - 1];
  const largestAsset = assets[0];

  return (
    <section
      aria-label="Twitch Emote and Badge Packager Workspace"
      className="rounded-xl border border-[#2c223d] bg-[#110f17] overflow-x-clip"
    >
      {/* Sticky Quick-Action Mode Bar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#261d36] bg-[#161220] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/gif"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            id="twitch-upload-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#3c3152] bg-[#201a2e] px-3.5 text-xs font-medium text-white hover:bg-[#2a223b]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Emote / Badge
          </button>
          <button
            id="twitch-sample-btn"
            type="button"
            onClick={() => loadStatic("/samples/emote-frog.png", "emote")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#5f34a6] bg-[#2b1a4a] px-3.5 text-xs font-medium text-[#e4d5ff] hover:bg-[#382261]"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          <button
            id="twitch-sample-gif-btn"
            type="button"
            onClick={async () => {
              const r = await fetch("/samples/emote-bounce.gif");
              await loadGif(await r.arrayBuffer(), "hype_emote");
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#362c4a] bg-[#1b1626] px-3 text-xs text-[#cbd5e1] hover:bg-[#241d33]"
          >
            <Film className="h-3.5 w-3.5 text-[#bf94ff]" />
            Sample GIF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Emote vs Badge Switcher */}
          <div className="inline-flex rounded-md border border-[#33274a] bg-[#110d1a] p-0.5">
            <button
              id="twitch-mode-emote"
              type="button"
              onClick={() => setMode("emote")}
              className={`min-h-[40px] rounded px-3 text-xs font-medium transition-colors ${
                mode === "emote" ? "bg-[#9146ff] text-white" : "text-[#a69cb8] hover:text-white"
              }`}
            >
              Emotes (112/56/28)
            </button>
            <button
              id="twitch-mode-badge"
              type="button"
              onClick={() => setMode("badge")}
              className={`min-h-[40px] rounded px-3 text-xs font-medium transition-colors ${
                mode === "badge" ? "bg-[#9146ff] text-white" : "text-[#a69cb8] hover:text-white"
              }`}
            >
              Badges (72/36/18)
            </button>
          </div>
          <button
            type="button"
            disabled={!assets.length || processing || zipBusy}
            onClick={() => void handleExportZip()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#9146ff] px-3.5 text-xs font-semibold text-white hover:bg-[#a970ff] disabled:opacity-35"
          >
            <Archive className="h-3.5 w-3.5" />
            ZIP
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6 p-5">
          {/* Simultaneous 3-Size Output Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {MODE_SIZES[mode].map((sz) => {
              const item = assets.find((a) => a.size === sz);
              return (
                <div
                  key={sz}
                  className="flex flex-col items-center justify-between rounded-lg border border-[#2c223f] bg-[#171321] p-4"
                >
                  <span className="font-mono text-xs font-semibold text-[#d6beff]">
                    {sz}×{sz}px
                  </span>
                  <div className="my-4 flex h-[120px] w-[120px] items-center justify-center rounded-md border border-[#332a47] checker-bg">
                    {item ? (
                      <img
                        src={item.url}
                        alt={`Twitch ${sz}px preview`}
                        width={sz}
                        height={sz}
                        className={pixelArt ? "pixelated" : ""}
                      />
                    ) : (
                      <span className="text-[11px] text-[#6d6480]">Empty</span>
                    )}
                  </div>
                  <div className="flex w-full items-center justify-between text-[11px] text-[#9ea6b8]">
                    <span className="truncate font-mono">{item ? formatBytes(item.blob.size) : "—"}</span>
                    {item && (
                      <a
                        href={item.url}
                        download={item.name}
                        className="text-[#c4b5fd] underline hover:text-white"
                      >
                        Save
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Edge-Halo / White-Fringe Alert */}
          {hasMedia && hasFringe && !defringe && (
            <div
              id="twitch-fringe-warning"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-950/25 px-4 py-3 text-xs text-amber-200"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  <strong>White-Fringe Detected ({fringePct}% of outer edges).</strong> Light
                  anti-aliased pixels may show as a bright halo inside Twitch Dark Mode chat.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDefringe(true)}
                className="rounded bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#141008] hover:bg-amber-300"
              >
                Defringe Edges
              </button>
            </div>
          )}

          {/* Dual Light & Dark Twitch Chat Bubbles */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Dark Mode Chat */}
            <div className="rounded-lg border border-[#2a2a33] bg-[#18181b] p-4">
              <p className="mb-2.5 font-mono text-[10px] uppercase tracking-wider text-[#adadb8]">
                Twitch Dark Chat (#18181B)
              </p>
              <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#efeff1]">
                {mode === "badge" && smallestAsset && (
                  <img
                    src={smallestAsset.url}
                    width={18}
                    height={18}
                    alt="Twitch badge dark chat 18px"
                    className={`inline-block h-[18px] w-[18px] ${pixelArt ? "pixelated" : ""}`}
                  />
                )}
                <span className="font-bold text-[#bf94ff]">HexaStreamer</span>
                <span>: chat look how crisp this looks</span>
                {smallestAsset && mode === "emote" && (
                  <img
                    src={smallestAsset.url}
                    width={28}
                    height={28}
                    alt="Twitch emote dark chat 28px"
                    className={`inline-block h-7 w-7 align-middle ${pixelArt ? "pixelated" : ""}`}
                  />
                )}
                {!smallestAsset && <span className="inline-block h-5 w-5 rounded bg-[#2c2c35]" />}
              </p>
            </div>

            {/* Light Mode Chat */}
            <div className="rounded-lg border border-[#d4d4d8] bg-[#f7f7f8] p-4">
              <p className="mb-2.5 font-mono text-[10px] uppercase tracking-wider text-[#53535f]">
                Twitch Light Chat (#F7F7F8)
              </p>
              <p className="flex flex-wrap items-center gap-1.5 text-[13px] text-[#1f1f23]">
                {mode === "badge" && smallestAsset && (
                  <img
                    src={smallestAsset.url}
                    width={18}
                    height={18}
                    alt="Twitch badge light chat 18px"
                    className={`inline-block h-[18px] w-[18px] ${pixelArt ? "pixelated" : ""}`}
                  />
                )}
                <span className="font-bold text-[#772ce8]">PixelMod</span>
                <span>: zero halo in light mode too</span>
                {smallestAsset && mode === "emote" && (
                  <img
                    src={smallestAsset.url}
                    width={28}
                    height={28}
                    alt="Twitch emote light chat 28px"
                    className={`inline-block h-7 w-7 align-middle ${pixelArt ? "pixelated" : ""}`}
                  />
                )}
                {!smallestAsset && <span className="inline-block h-5 w-5 rounded bg-[#e4e4e7]" />}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <aside className="flex flex-col gap-4 border-t border-[#261d36] bg-[#15111e] p-4 lg:border-t-0 lg:border-l">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#a69cb8]">
              Resampling Engine
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPixelArt(false)}
                className={`min-h-[44px] rounded-md border text-xs font-medium ${
                  !pixelArt
                    ? "border-[#9146ff] bg-[#9146ff]/20 text-white"
                    : "border-[#312645] bg-[#1a1526] text-[#9fa5b5]"
                }`}
              >
                Lanczos3
              </button>
              <button
                id="twitch-pixelart-btn"
                type="button"
                onClick={() => setPixelArt(true)}
                className={`min-h-[44px] rounded-md border text-xs font-medium ${
                  pixelArt
                    ? "border-[#9146ff] bg-[#9146ff]/20 text-white"
                    : "border-[#312645] bg-[#1a1526] text-[#9fa5b5]"
                }`}
              >
                Pixel-Art
              </button>
            </div>
          </div>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-md border border-[#2f2542] bg-[#1b1627] px-3 py-2.5 text-xs">
            <div>
              <span className="block font-medium text-white">28px / 56px Crisp Sharpen</span>
              <span className="block text-[11px] text-[#968ea6]">Subtle unsharp pass via Pica</span>
            </div>
            <input
              type="checkbox"
              disabled={pixelArt || isGif}
              checked={sharpen}
              onChange={(e) => setSharpen(e.target.checked)}
              className="h-4 w-4 accent-[#9146ff]"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-md border border-[#2f2542] bg-[#1b1627] px-3 py-2.5 text-xs">
            <div>
              <span className="block font-medium text-white">Strip White Edge Fringe</span>
              <span className="block text-[11px] text-[#968ea6]">Clears pale alpha halos</span>
            </div>
            <input
              type="checkbox"
              disabled={isGif}
              checked={defringe}
              onChange={(e) => setDefringe(e.target.checked)}
              className="h-4 w-4 accent-[#9146ff]"
            />
          </label>

          <div className="rounded-lg border border-[#2a213b] bg-[#110d19] p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[#968ea6]">Largest File</span>
              <span className="font-mono text-white">
                {largestAsset ? formatBytes(largestAsset.blob.size) : "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#968ea6]">Twitch Limit</span>
              <span className="font-mono text-[#bf94ff]">
                {isGif ? "512 KB / size" : "1 MB / size"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 pt-1 text-[11px] text-[#a7f3d0]">
              {hasMedia ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Files named for manual upload</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-[#bf94ff]" />
                  <span>Bundles all 3 sizes inside .zip</span>
                </>
              )}
            </div>
          </div>

          <button
            id="twitch-zip-btn"
            type="button"
            disabled={!assets.length || processing || zipBusy}
            onClick={() => void handleExportZip()}
            className="mt-auto flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#9146ff] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#a970ff] disabled:opacity-35"
          >
            {processing || zipBusy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Archive className="h-3.5 w-3.5" />
            )}
            {zipBusy
              ? "Bundling ZIP…"
              : processing
                ? "Resizing…"
                : `Download 3-Size ${mode === "emote" ? "Emote" : "Badge"} ZIP`}
          </button>
        </aside>
      </div>

      <div className="rounded-b-xl border-t border-[#261d36] bg-[#0d0b12] px-4 py-2 text-[11px] text-[#a69cb8]">
        <span id="twitch-status">{status}</span>
      </div>
    </section>
  );
}
