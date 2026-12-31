"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Upload,
  Wand2,
} from "lucide-react";
import { evaluateByteBudget, findAlphaBoundingBox, formatBytes } from "@/lib/image-metrics";
import type { DecodedGifFrame } from "@/lib/gif-pipeline";

type DiscordMode = "emoji" | "sticker";
type DiscordTheme = "dark" | "ash" | "onyx";

const MODE_SPEC = {
  emoji: { size: 128, maxBytes: 256 * 1024, label: "Emoji (128×128)", limitLabel: "256 KB" },
  sticker: { size: 320, maxBytes: 512 * 1024, label: "Sticker (320×320)", limitLabel: "512 KB" },
} as const;

const THEME_CLASSES: Record<DiscordTheme, { bg: string; pill: string; pillActive: string; text: string; muted: string; name: string }> = {
  dark: {
    bg: "bg-[#313338] border-[#3f4147]",
    pill: "bg-[#2b2d31] border-[#3f4147] text-[#dbdee1]",
    pillActive: "bg-[#3b426b] border-[#5865f2] text-white",
    text: "text-[#f2f3f5]",
    muted: "text-[#949ba4]",
    name: "Dark",
  },
  ash: {
    bg: "bg-[#1e1f22] border-[#2e3035]",
    pill: "bg-[#26272b] border-[#36383f] text-[#dbdee1]",
    pillActive: "bg-[#343b63] border-[#5865f2] text-white",
    text: "text-[#f2f3f5]",
    muted: "text-[#949ba4]",
    name: "Ash",
  },
  onyx: {
    bg: "bg-[#090a0c] border-[#1f2127]",
    pill: "bg-[#14161a] border-[#262930] text-[#e5e7eb]",
    pillActive: "bg-[#262b4d] border-[#5865f2] text-white",
    text: "text-white",
    muted: "text-[#8e9297]",
    name: "Onyx",
  },
};

export function DiscordEmojiStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const srcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gifFramesRef = useRef<DecodedGifFrame[] | null>(null);
  const outUrlRef = useRef<string | null>(null);

  const [mode, setMode] = useState<DiscordMode>("emoji");
  const [theme, setTheme] = useState<DiscordTheme>("dark");
  const [isGif, setIsGif] = useState(false);
  const [hasMedia, setHasMedia] = useState(false);
  const [fileName, setFileName] = useState("discord-emoji");
  const [fpsScale, setFpsScale] = useState(1);
  const [colors, setColors] = useState(128);
  const [trimAlpha, setTrimAlpha] = useState(true);
  const [pixelArt, setPixelArt] = useState(false);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBytes, setOutBytes] = useState(0);
  const [frameCount, setFrameCount] = useState(1);
  const [origFrames, setOrigFrames] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [status, setStatus] = useState("Load a PNG, WebP, or heavy GIF to squeeze it under Discord's strict byte limit.");

  const spec = MODE_SPEC[mode];
  const budget = evaluateByteBudget(outBytes, spec.maxBytes);
  const tClass = THEME_CLASSES[theme];

  const updateUrl = (nextUrl: string) => {
    if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
    outUrlRef.current = nextUrl;
    setOutUrl(nextUrl);
  };

  useEffect(() => {
    return () => {
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
    };
  }, []);

  const renderAsset = useCallback(async () => {
    const src = srcCanvasRef.current;
    if (!src || !hasMedia) return;
    setProcessing(true);

    try {
      const sCtx = src.getContext("2d", { willReadFrequently: true })!;
      const bbox = trimAlpha
        ? findAlphaBoundingBox(sCtx.getImageData(0, 0, src.width, src.height).data, src.width, src.height, 10)
        : { x: 0, y: 0, width: src.width, height: src.height, trimmedPixels: 0 };
      const side = Math.max(bbox.width, bbox.height);
      const sx = bbox.x + bbox.width / 2 - side / 2;
      const sy = bbox.y + bbox.height / 2 - side / 2;

      if (isGif && gifFramesRef.current && gifFramesRef.current.length > 0) {
        const { encodeFramesToGif } = await import("@/lib/gif-pipeline");
        const enc = await encodeFramesToGif(gifFramesRef.current, {
          targetWidth: spec.size,
          targetHeight: spec.size,
          fpsScale,
          maxColors: colors,
          pixelArt,
          crop: { sx, sy, sw: side, sh: side },
        });
        setFrameCount(enc.frameCount);
        setOutBytes(enc.bytes);
        updateUrl(enc.url);
        setStatus(
          enc.bytes <= spec.maxBytes
            ? `Fits Discord ${spec.label}: ${formatBytes(enc.bytes)} / ${spec.limitLabel} (${enc.frameCount} frames, ${colors} colors).`
            : `Over ${spec.limitLabel} by ${formatBytes(enc.bytes - spec.maxBytes)}. Click Auto-Fit Under Limit or drop FPS/colors.`
        );
      } else {
        const out = document.createElement("canvas");
        out.width = spec.size;
        out.height = spec.size;
        const oCtx = out.getContext("2d")!;
        oCtx.imageSmoothingEnabled = !pixelArt;
        oCtx.imageSmoothingQuality = pixelArt ? "low" : "high";
        oCtx.drawImage(src, sx, sy, side, side, 0, 0, spec.size, spec.size);

        const blob = await new Promise<Blob>((resolve, reject) =>
          out.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png")
        );
        setFrameCount(1);
        setOutBytes(blob.size);
        updateUrl(URL.createObjectURL(blob));
        setStatus(`Export ready: ${spec.size}×${spec.size} PNG (${formatBytes(blob.size)} / ${spec.limitLabel}).`);
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Compression failed.");
    } finally {
      setProcessing(false);
    }
  }, [hasMedia, isGif, spec.size, spec.maxBytes, spec.label, spec.limitLabel, fpsScale, colors, trimAlpha, pixelArt]);

  useEffect(() => {
    if (!hasMedia) return;
    const t = setTimeout(() => {
      void renderAsset();
    }, 200);
    return () => clearTimeout(t);
  }, [hasMedia, renderAsset]);

  // Progressive automatic search to drop animated GIF strictly beneath the byte cap
  const handleAutoFit = async () => {
    if (!isGif || !gifFramesRef.current) return;
    setProcessing(true);
    setStatus(`Auto-fitting strictly under ${spec.limitLabel}…`);
    const { encodeFramesToGif } = await import("@/lib/gif-pipeline");
    const src = srcCanvasRef.current!;
    const bbox = trimAlpha
      ? findAlphaBoundingBox(
          src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, src.width, src.height).data,
          src.width,
          src.height,
          10
        )
      : { x: 0, y: 0, width: src.width, height: src.height, trimmedPixels: 0 };
    const side = Math.max(bbox.width, bbox.height);
    const crop = {
      sx: bbox.x + bbox.width / 2 - side / 2,
      sy: bbox.y + bbox.height / 2 - side / 2,
      sw: side,
      sh: side,
    };

    const attempts: [number, number][] = [
      [0.9, 128],
      [0.8, 96],
      [0.7, 64],
      [0.55, 64],
      [0.5, 48],
      [0.4, 32],
      [0.3, 32],
    ];

    for (const [f, c] of attempts) {
      const enc = await encodeFramesToGif(gifFramesRef.current, {
        targetWidth: spec.size,
        targetHeight: spec.size,
        fpsScale: f,
        maxColors: c,
        pixelArt,
        crop,
      });
      if (enc.bytes <= spec.maxBytes) {
        setFpsScale(f);
        setColors(c);
        setFrameCount(enc.frameCount);
        setOutBytes(enc.bytes);
        updateUrl(enc.url);
        setProcessing(false);
        setStatus(`Auto-fitted under ${spec.limitLabel}: ${formatBytes(enc.bytes)} (${enc.frameCount}f, ${c} colors).`);
        return;
      }
      URL.revokeObjectURL(enc.url);
    }
    setProcessing(false);
    setStatus("GIF is unusually complex — try switching to Emoji mode (128px) or trimming animation length.");
  };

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
      setFileName(name.replace(/\.[^.]+$/, "") || "discord-emoji");
      setIsGif(false);
      setOrigFrames(1);
      setHasMedia(true);
      revoke?.();
    };
    img.onerror = () => {
      setStatus("Could not decode image file.");
      revoke?.();
    };
    img.src = url;
  };

  const loadGif = async (buf: ArrayBuffer, name: string) => {
    setProcessing(true);
    setStatus("Decoding animated GIF locally…");
    try {
      const { decodeGifToFrames } = await import("@/lib/gif-pipeline");
      const decoded = await decodeGifToFrames(buf);
      gifFramesRef.current = decoded.frames;
      srcCanvasRef.current = decoded.frames[0].canvas;
      setOrigFrames(decoded.frames.length);
      setFileName(name.replace(/\.[^.]+$/, "") || "discord-anim");
      setIsGif(true);
      setFpsScale(1);
      setColors(128);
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

  const handleDownload = () => {
    if (!outUrl) return;
    const ext = isGif ? "gif" : "png";
    const a = document.createElement("a");
    a.href = outUrl;
    a.download = `${fileName}_${mode}_${spec.size}.${ext}`;
    a.click();
  };

  return (
    <section
      aria-label="Discord Emoji and Sticker Compressor Workspace"
      className="rounded-xl border border-[#282d47] bg-[#10121a] overflow-x-clip"
    >
      {/* Sticky Quick-Action Toolbar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#222740] bg-[#151824] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/gif"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            id="discord-emoji-upload-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#343b5c] bg-[#1e2336] px-3.5 text-xs font-medium text-white hover:bg-[#272e47]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Emoji / GIF
          </button>
          <button
            id="discord-emoji-sample-btn"
            type="button"
            onClick={async () => {
              const r = await fetch("/samples/emote-bounce.gif");
              await loadGif(await r.arrayBuffer(), "bounce-frog");
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#5865f2] bg-[#5865f2]/20 px-3.5 text-xs font-medium text-[#c9cfff] hover:bg-[#5865f2]/30"
          >
            <Film className="h-3.5 w-3.5" />
            Load Sample Image (GIF)
          </button>
          <button
            type="button"
            onClick={() => loadStatic("/samples/emote-frog.png", "frog-static")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2f354e] bg-[#191d2b] px-3 text-xs text-[#cbd5e1] hover:bg-[#23293d]"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[#818cf8]" />
            Sample PNG
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Emoji vs Sticker */}
          <div className="inline-flex rounded-md border border-[#2e3452] bg-[#0f1119] p-0.5">
            <button
              id="discord-mode-emoji"
              type="button"
              onClick={() => setMode("emoji")}
              className={`min-h-[40px] rounded px-3 text-xs font-medium ${
                mode === "emoji" ? "bg-[#5865f2] text-white" : "text-[#9da5bf] hover:text-white"
              }`}
            >
              Emoji · 128px
            </button>
            <button
              id="discord-mode-sticker"
              type="button"
              onClick={() => setMode("sticker")}
              className={`min-h-[40px] rounded px-3 text-xs font-medium ${
                mode === "sticker" ? "bg-[#5865f2] text-white" : "text-[#9da5bf] hover:text-white"
              }`}
            >
              Sticker · 320px
            </button>
          </div>
          <button
            type="button"
            disabled={!outUrl || processing}
            onClick={handleDownload}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#5865f2] px-3.5 text-xs font-semibold text-white hover:bg-[#6a76ff] disabled:opacity-35"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5 p-5">
          {/* Strict Hard-Limit Budget Meter */}
          <div className="rounded-xl border border-[#252a42] bg-[#141722] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {budget.withinLimit || !hasMedia ? (
                  <CheckCircle2 className={`h-4 w-4 ${hasMedia ? "text-emerald-400" : "text-[#5865f2]"}`} />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-[#f43f5e]" />
                )}
                <span className="text-sm font-semibold text-white">
                  {hasMedia
                    ? budget.withinLimit
                      ? "PASSES HARD LIMIT"
                      : "EXCEEDS DISCORD LIMIT"
                    : `Budget Meter (${spec.limitLabel} cap)`}
                </span>
              </div>
              <span
                id="discord-budget-readout"
                className={`font-mono text-sm font-bold ${
                  !hasMedia
                    ? "text-[#9ca5b8]"
                    : budget.withinLimit
                      ? "text-emerald-400"
                      : "text-[#fb7185]"
                }`}
              >
                {hasMedia ? `${formatBytes(outBytes)} / ${spec.limitLabel}` : `0 KB / ${spec.limitLabel}`}
              </span>
            </div>

            <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#22273a]">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: hasMedia ? `${Math.min(100, Math.round(budget.ratio * 100))}%` : "0%",
                  backgroundColor: budget.withinLimit ? "#22c55e" : "#f43f5e",
                }}
              />
            </div>

            <div className="mt-2 flex flex-wrap justify-between text-[11px] text-[#98a2b3]">
              <span>
                {hasMedia
                  ? `${Math.round(budget.ratio * 100)}% of budget used`
                  : `Drop a file to check against ${spec.limitLabel}`}
              </span>
              {hasMedia && (
                <span>
                  {budget.withinLimit
                    ? `${formatBytes(budget.remainingBytes)} headroom left`
                    : `${formatBytes(budget.overageBytes)} over cap`}
                </span>
              )}
            </div>
          </div>

          {/* Live Discord Theme Preview: Dark / Ash / Onyx */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#cfd6e4]">
                Discord Message &amp; Reaction Pill Preview
              </span>
              <div className="inline-flex rounded border border-[#2a3048] bg-[#141722] p-0.5">
                {(["dark", "ash", "onyx"] as DiscordTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                      theme === t ? "bg-[#5865f2] text-white" : "text-[#9ca5b8] hover:text-white"
                    }`}
                  >
                    {THEME_CLASSES[t].name}
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-xl border p-5 transition-colors ${tClass.bg}`}>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5865f2] text-xs font-bold text-white">
                  DG
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-baseline gap-2">
                    <span className={`text-sm font-semibold ${tClass.text}`}>ModWump</span>
                    <span className={`text-[11px] ${tClass.muted}`}>Today at 4:20 PM</span>
                  </div>

                  {/* Standalone 48px jumbo emoji preview */}
                  <div className="flex items-end gap-4">
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-white/10 checker-bg">
                      {outUrl ? (
                        <img
                          id="discord-emoji-jumbo"
                          src={outUrl}
                          width={mode === "sticker" ? 56 : 48}
                          height={mode === "sticker" ? 56 : 48}
                          alt="Jumbo 48px Discord emoji preview"
                          className={`object-contain ${mode === "sticker" ? "h-14 w-14" : "h-12 w-12"} ${pixelArt ? "pixelated" : ""}`}
                        />
                      ) : (
                        <span className="text-[10px] text-[#7c8699]">48px</span>
                      )}
                    </div>
                    <div className="text-[11px] space-y-0.5">
                      <p className={tClass.text}>
                        {mode === "emoji" ? "Standalone Jumbo Emoji (48×48)" : "Discord Sticker Card"}
                      </p>
                      <p className={tClass.muted}>
                        Exported at native {spec.size}×{spec.size}px ({isGif ? `${frameCount} frames` : "static PNG"})
                      </p>
                    </div>
                  </div>

                  {/* Reaction Pills showing tiny 16px render */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${tClass.pillActive}`}>
                      {outUrl ? (
                        <img src={outUrl} width={16} height={16} alt="Discord 16px reaction icon" className="h-4 w-4 object-contain" />
                      ) : (
                        <span className="h-3.5 w-3.5 rounded-sm bg-[#5865f2]" />
                      )}
                      <span>24</span>
                    </span>
                    <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs ${tClass.pill}`}>
                      <span>🔥</span>
                      <span>7</span>
                    </span>
                    <span className={`text-[10px] ${tClass.muted} ml-1`}>16px reaction pill scale</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <aside className="flex flex-col gap-4 border-t border-[#222740] bg-[#141724] p-4 lg:border-t-0 lg:border-l">
          {isGif && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#b5beff]">
                  GIF Shrinker Controls
                </span>
                <span className="font-mono text-[11px] text-[#98a2b3]">
                  {frameCount} / {origFrames}f
                </span>
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="discord-fps" className="text-[#cbd5e1]">
                    FPS / Frame-Skip
                  </label>
                  <span className="font-mono text-[#98a2b3]">{Math.round(fpsScale * 100)}%</span>
                </div>
                <input
                  id="discord-fps"
                  type="range"
                  min={0.25}
                  max={1}
                  step={0.05}
                  value={fpsScale}
                  onChange={(e) => setFpsScale(Number(e.target.value))}
                  style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                  className="studio-slider mt-2 w-full"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="discord-colors" className="text-[#cbd5e1]">
                    Color Palette Quantizer
                  </label>
                  <span className="font-mono text-[#98a2b3]">{colors} colors</span>
                </div>
                <input
                  id="discord-colors"
                  type="range"
                  min={32}
                  max={256}
                  step={16}
                  value={colors}
                  onChange={(e) => setColors(Number(e.target.value))}
                  style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                  className="studio-slider mt-2 w-full"
                />
              </div>

              <button
                id="discord-autofit-btn"
                type="button"
                disabled={processing}
                onClick={() => void handleAutoFit()}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-[#5865f2] bg-[#5865f2]/18 px-3 text-xs font-semibold text-[#d3d8ff] hover:bg-[#5865f2]/30 disabled:opacity-40"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Auto-Fit Under {spec.limitLabel}
              </button>
            </div>
          )}

          <div className="space-y-2.5 border-t border-[#222740] pt-3">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-md border border-[#2a304a] bg-[#1a1f30] px-3 py-2 text-xs">
              <span className="text-[#e2e8f0]">Auto-Trim Empty Alpha</span>
              <input
                type="checkbox"
                checked={trimAlpha}
                onChange={(e) => setTrimAlpha(e.target.checked)}
                className="h-4 w-4 accent-[#5865f2]"
              />
            </label>
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-md border border-[#2a304a] bg-[#1a1f30] px-3 py-2 text-xs">
              <span className="text-[#e2e8f0]">Pixel-Art Crisp Scaling</span>
              <input
                type="checkbox"
                checked={pixelArt}
                onChange={(e) => setPixelArt(e.target.checked)}
                className="h-4 w-4 accent-[#5865f2]"
              />
            </label>
          </div>

          <button
            id="discord-emoji-download-btn"
            type="button"
            disabled={!outUrl || processing}
            onClick={handleDownload}
            className="mt-auto flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#5865f2] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6a76ff] disabled:opacity-35"
          >
            {processing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {processing ? "Compressing…" : `Download ${spec.size}×${spec.size} ${isGif ? "GIF" : "PNG"}`}
          </button>
        </aside>
      </div>

      <div className="rounded-b-xl border-t border-[#222740] bg-[#0c0e15] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="discord-emoji-status">{status}</span>
      </div>
    </section>
  );
}
