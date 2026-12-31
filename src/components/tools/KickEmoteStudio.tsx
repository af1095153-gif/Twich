"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Scissors,
  Upload,
} from "lucide-react";
import {
  computeLegibilityScore,
  evaluateByteBudget,
  findAlphaBoundingBox,
  formatBytes,
} from "@/lib/image-metrics";
import type { DecodedGifFrame } from "@/lib/gif-pipeline";

const KICK_SIZE = 500;
const KICK_MAX_BYTES = 1024 * 1024; // 1 MB hard ceiling

export function KickEmoteStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const srcCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const gifFramesRef = useRef<DecodedGifFrame[] | null>(null);
  const outUrlRef = useRef<string | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);

  // Zero-setState drag refs (60fps GPU translate3d)
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const [hasMedia, setHasMedia] = useState(false);
  const [isGif, setIsGif] = useState(false);
  const [fileName, setFileName] = useState("kick-emote");
  const [autoTrim, setAutoTrim] = useState(true);
  const [paddingPct, setPaddingPct] = useState(4);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [gifColors, setGifColors] = useState(128);
  const [gifFpsScale, setGifFpsScale] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [outBytes, setOutBytes] = useState(0);
  const [trimmedCount, setTrimmedCount] = useState(0);
  const [legibilityWarn, setLegibilityWarn] = useState<string | null>(null);
  const [frameCount, setFrameCount] = useState(1);
  const [status, setStatus] = useState("Upload a PNG, WebP, or GIF — or load a sample asset.");

  const setOutputBlobUrl = (url: string) => {
    if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
    outUrlRef.current = url;
    setOutUrl(url);
  };

  useEffect(() => {
    panRef.current = { x: panX, y: panY };
  }, [panX, panY]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    return () => {
      if (outUrlRef.current) URL.revokeObjectURL(outUrlRef.current);
    };
  }, []);

  const computeCropBox = useCallback(
    (canvas: HTMLCanvasElement) => {
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const bbox = autoTrim
        ? findAlphaBoundingBox(imgData.data, canvas.width, canvas.height, 12)
        : { x: 0, y: 0, width: canvas.width, height: canvas.height, trimmedPixels: 0 };

      setTrimmedCount(bbox.trimmedPixels);

      const baseSide = Math.max(bbox.width, bbox.height);
      const paddedSide = baseSide * (1 + (paddingPct * 2) / 100);
      const sw = paddedSide / zoom;
      const cx = bbox.x + bbox.width / 2 - (panX / 100) * sw * 0.4;
      const cy = bbox.y + bbox.height / 2 - (panY / 100) * sw * 0.4;
      return { sx: cx - sw / 2, sy: cy - sw / 2, sw, sh: sw };
    },
    [autoTrim, paddingPct, panX, panY, zoom]
  );

  const rebuildOutput = useCallback(async () => {
    const src = srcCanvasRef.current;
    if (!src || !hasMedia) return;
    setProcessing(true);

    try {
      const crop = computeCropBox(src);

      const tiny = document.createElement("canvas");
      tiny.width = 32;
      tiny.height = 32;
      const tCtx = tiny.getContext("2d", { willReadFrequently: true })!;
      tCtx.imageSmoothingEnabled = true;
      tCtx.imageSmoothingQuality = "high";
      tCtx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, 32, 32);
      const leg = computeLegibilityScore(tCtx.getImageData(0, 0, 32, 32).data, 32, 32);
      setLegibilityWarn(leg.warning);

      if (isGif && gifFramesRef.current && gifFramesRef.current.length > 0) {
        const { encodeFramesToGif } = await import("@/lib/gif-pipeline");
        const res = await encodeFramesToGif(gifFramesRef.current, {
          targetWidth: KICK_SIZE,
          targetHeight: KICK_SIZE,
          fpsScale: gifFpsScale,
          maxColors: gifColors,
          crop,
        });
        setFrameCount(res.frameCount);
        setOutBytes(res.bytes);
        setOutputBlobUrl(res.url);
        setStatus(
          res.bytes <= KICK_MAX_BYTES
            ? `Ready for Kick: ${KICK_SIZE}×${KICK_SIZE} GIF (${formatBytes(res.bytes)}, ${res.frameCount} frames).`
            : `Over Kick's 1 MB limit (${formatBytes(res.bytes)}). Lower FPS or palette colors.`
        );
      } else {
        const out = document.createElement("canvas");
        out.width = KICK_SIZE;
        out.height = KICK_SIZE;
        const oCtx = out.getContext("2d")!;
        oCtx.imageSmoothingEnabled = true;
        oCtx.imageSmoothingQuality = "high";
        oCtx.drawImage(src, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, KICK_SIZE, KICK_SIZE);

        const blob = await new Promise<Blob>((resolve, reject) =>
          out.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG export failed"))), "image/png")
        );
        setFrameCount(1);
        setOutBytes(blob.size);
        setOutputBlobUrl(URL.createObjectURL(blob));
        setStatus(`Ready for Kick: ${KICK_SIZE}×${KICK_SIZE} transparent PNG (${formatBytes(blob.size)}).`);
      }
      if (cropImgRef.current) {
        cropImgRef.current.style.transform = "translate3d(0px, 0px, 0)";
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Failed to package emote.");
    } finally {
      setProcessing(false);
    }
  }, [hasMedia, isGif, computeCropBox, gifFpsScale, gifColors]);

  // 200ms debounce prevents main-thread churn while dragging sliders
  useEffect(() => {
    if (!hasMedia) return;
    const t = setTimeout(() => {
      void rebuildOutput();
    }, 200);
    return () => clearTimeout(t);
  }, [hasMedia, rebuildOutput]);

  const loadStaticFromUrl = (url: string, name: string, revoke?: () => void) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext("2d")!.drawImage(img, 0, 0);
      srcCanvasRef.current = c;
      gifFramesRef.current = null;
      panRef.current = { x: 0, y: 0 };
      zoomRef.current = 1;
      setFileName(name.replace(/\.[^.]+$/, "") || "kick-emote");
      setIsGif(false);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setHasMedia(true);
      revoke?.();
    };
    img.onerror = () => {
      setStatus("Could not load that image.");
      revoke?.();
    };
    img.src = url;
  };

  const loadGifFromBuffer = async (buf: ArrayBuffer, name: string) => {
    setProcessing(true);
    setStatus("Decoding GIF frames locally…");
    try {
      const { decodeGifToFrames } = await import("@/lib/gif-pipeline");
      const decoded = await decodeGifToFrames(buf);
      gifFramesRef.current = decoded.frames;
      srcCanvasRef.current = decoded.frames[0].canvas;
      panRef.current = { x: 0, y: 0 };
      zoomRef.current = 1;
      setFileName(name.replace(/\.[^.]+$/, "") || "kick-animated");
      setIsGif(true);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setGifFpsScale(decoded.frames.length > 16 ? 0.65 : 1);
      setGifColors(96);
      setHasMedia(true);
    } catch (err) {
      setProcessing(false);
      setStatus(err instanceof Error ? err.message : "Failed to decode animated GIF.");
    }
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) {
      const buf = await file.arrayBuffer();
      await loadGifFromBuffer(buf, file.name);
      return;
    }
    const url = URL.createObjectURL(file);
    loadStaticFromUrl(url, file.name, () => URL.revokeObjectURL(url));
  };

  const budget = evaluateByteBudget(outBytes, KICK_MAX_BYTES);

  const handleDownload = () => {
    if (!outUrl) return;
    const ext = isGif ? "gif" : "png";
    const a = document.createElement("a");
    a.href = outUrl;
    a.download = `${fileName}_kick_500x500.${ext}`;
    a.click();
  };

  return (
    <section
      aria-label="Kick Emote Resizer Workspace"
      className="rounded-xl border border-[#223222] bg-[#101311] overflow-x-clip"
    >
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#1d2b1d] bg-[#131814] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg,image/gif"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            id="kick-upload-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2e4030] bg-[#1a221b] px-3.5 text-xs font-medium text-white hover:bg-[#222e24]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload PNG / GIF
          </button>
          <button
            id="kick-sample-btn"
            type="button"
            onClick={() => loadStaticFromUrl("/samples/emote-frog.png", "hype-frog-kick")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2f6e18] bg-[#16290f] px-3.5 text-xs font-medium text-[#8bff61] hover:bg-[#1e3714]"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          <button
            id="kick-sample-gif-btn"
            type="button"
            onClick={async () => {
              setStatus("Loading animated sample GIF…");
              const res = await fetch("/samples/emote-bounce.gif");
              await loadGifFromBuffer(await res.arrayBuffer(), "bounce-frog-kick");
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#2b3c2d] bg-[#161c17] px-3 text-xs font-medium text-[#cbd5e1] hover:bg-[#202921]"
          >
            <Film className="h-3.5 w-3.5 text-[#53fc18]" />
            Sample GIF
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden sm:inline font-mono text-[11px] text-[#86efac]">
            500×500px · Max 1.00 MB
          </span>
          <button
            type="button"
            disabled={!hasMedia}
            onClick={() => {
              panRef.current = { x: 0, y: 0 };
              zoomRef.current = 1;
              setPanX(0);
              setPanY(0);
              setZoom(1);
              setPaddingPct(4);
              setAutoTrim(true);
            }}
            className="inline-flex min-h-[44px] items-center rounded-md border border-[#2b3c2d] bg-[#161c17] px-3 text-xs text-[#cbd5e1] hover:bg-[#202921] disabled:opacity-35"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!outUrl || processing}
            onClick={handleDownload}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#53fc18] px-3.5 text-xs font-bold text-[#091107] hover:bg-[#70ff3c] disabled:opacity-35"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.05fr_0.95fr_300px]">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className="flex flex-col items-center justify-center gap-4 checker-bg p-6 min-h-[360px]"
        >
          {!hasMedia ? (
            <div className="max-w-xs rounded-xl border border-dashed border-[#33522e] bg-[#0e140f] p-6 text-center">
              <Scissors className="mx-auto h-7 w-7 text-[#53fc18]" />
              <p className="mt-3 text-sm font-medium text-white">Drop an emote or badge</p>
              <p className="mt-1 text-xs text-[#98a2b3]">
                Accepts PNG, WebP, JPG, or animated GIF. Auto-crops transparent borders and lets you drag-recenter at 60fps.
              </p>
            </div>
          ) : (
            <>
              <div
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragRef.current = {
                    sx: e.clientX,
                    sy: e.clientY,
                    px: panRef.current.x,
                    py: panRef.current.y,
                  };
                }}
                onPointerMove={(e) => {
                  if (!dragRef.current || !cropImgRef.current) return;
                  const dx = e.clientX - dragRef.current.sx;
                  const dy = e.clientY - dragRef.current.sy;
                  cropImgRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
                  panRef.current = {
                    x: Math.max(-50, Math.min(50, Math.round(dragRef.current.px + (dx / 260) * 100))),
                    y: Math.max(-50, Math.min(50, Math.round(dragRef.current.py + (dy / 260) * 100))),
                  };
                }}
                onPointerUp={() => {
                  if (dragRef.current) {
                    setPanX(panRef.current.x);
                    setPanY(panRef.current.y);
                  }
                  dragRef.current = null;
                }}
                onPointerCancel={() => {
                  dragRef.current = null;
                  if (cropImgRef.current) cropImgRef.current.style.transform = "translate3d(0px, 0px, 0)";
                }}
                title="Drag to reposition crop"
                className="relative h-[260px] w-[260px] overflow-hidden rounded-lg border border-[#32542b] checker-bg shadow-md cursor-grab active:cursor-grabbing touch-none select-none"
              >
                {outUrl && (
                  <img
                    ref={cropImgRef}
                    id="kick-preview-img"
                    src={outUrl}
                    width={500}
                    height={500}
                    draggable={false}
                    alt="Kick 500x500 resized emote preview"
                    className="h-full w-full object-contain pointer-events-none will-change-transform"
                  />
                )}
                {processing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/65">
                    <Loader2 className="h-6 w-6 animate-spin text-[#53fc18]" />
                    <span className="font-mono text-[10px] text-[#8bff61]">
                      {isGif ? "Encoding GIF…" : "Rendering…"}
                    </span>
                  </div>
                )}
                <span className="absolute bottom-2 left-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-[#8bff61]">
                  500×500 {isGif ? `GIF · ${frameCount}f` : "PNG"}
                </span>
              </div>

              <div className="w-full max-w-[280px] rounded-lg border border-[#243424] bg-[#0f1410] p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-[#e2e8f0]">
                    {budget.withinLimit ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#53fc18]" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 text-[#f43f5e]" />
                    )}
                    Kick 1 MB Limit
                  </span>
                  <span
                    id="kick-size-gauge"
                    className={`font-mono font-semibold ${
                      budget.withinLimit ? "text-[#8bff61]" : "text-[#fb7185]"
                    }`}
                  >
                    {formatBytes(outBytes)} / 1 MB
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1e2920]">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.round(budget.ratio * 100))}%`,
                      backgroundColor: budget.withinLimit ? "#53fc18" : "#f43f5e",
                    }}
                  />
                </div>
                {trimmedCount > 0 && autoTrim && (
                  <p className="mt-2 text-[11px] text-[#86efac]">
                    Trimmed {trimmedCount.toLocaleString()} transparent margin pixels.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Center: Live Kick Dark-Mode Chat & Multi-Scale Preview */}
        <div className="border-t border-[#1d2b1d] bg-[#0b0e0f] p-5 xl:border-t-0 xl:border-l">
          <div className="flex items-center justify-between border-b border-[#1c2326] pb-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#cfd6e4]">
              Live Kick Chat Simulator
            </span>
            <span className="rounded bg-[#152414] px-2 py-0.5 font-mono text-[10px] text-[#53fc18]">
              32 / 64 / 128px
            </span>
          </div>

          <div className="mt-4 space-y-3 rounded-lg border border-[#1d2428] bg-[#0e1113] p-3.5 text-[13px] leading-relaxed">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-sm bg-[#162b12] border border-[#53fc18]/40 overflow-hidden">
                {outUrl ? (
                  <img src={outUrl} width={14} height={14} alt="Kick sub badge preview" className="h-3.5 w-3.5 object-contain" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-[#53fc18]" />
                )}
              </span>
              <span className="font-semibold text-[#53fc18]">GreenClipz</span>
              <span className="text-[#94a3b8]">:</span>
              <span className="text-[#f1f5f9]">no way that clutch actually landed</span>
              {outUrl && (
                <img src={outUrl} width={28} height={28} alt="Kick chat emote at 28px" className="inline-block h-7 w-7 object-contain align-middle" />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[#38bdf8]">MidnightVibe</span>
              <span className="text-[#94a3b8]">:</span>
              <span className="text-[#f1f5f9]">spam it in chat!!</span>
              {outUrl && (
                <>
                  <img src={outUrl} width={32} height={32} alt="Kick chat emote at 32px" className="inline-block h-8 w-8 object-contain align-middle" />
                  <img src={outUrl} width={32} height={32} alt="Kick chat emote at 32px" className="inline-block h-8 w-8 object-contain align-middle" />
                  <img src={outUrl} width={32} height={32} alt="Kick chat emote at 32px" className="inline-block h-8 w-8 object-contain align-middle" />
                </>
              )}
            </div>

            <div className="border-t border-[#1b2226] pt-3">
              <span className="text-[11px] text-[#8d96a8]">Kick auto-scaled display strip:</span>
              <div className="mt-2.5 flex items-end gap-4">
                {[128, 64, 32].map((sz) => (
                  <div key={sz} className="flex flex-col items-center gap-1">
                    <div
                      style={{ width: Math.min(82, sz), height: Math.min(82, sz) }}
                      className="flex items-center justify-center rounded border border-[#222c30] bg-[#14181b] p-1"
                    >
                      {outUrl ? (
                        <img
                          src={outUrl}
                          width={sz}
                          height={sz}
                          alt={`Kick emote ${sz}px preview`}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="h-4 w-4 rounded bg-[#2a3338]" />
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#7c8699]">{sz}px</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {legibilityWarn && (
            <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-950/30 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>{legibilityWarn}</span>
            </div>
          )}

          {hasMedia && !legibilityWarn && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-[#244120] bg-[#111e10] p-2.5 text-xs text-[#a3f788]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#53fc18]" />
              <span>Silhouette contrast reads cleanly at 28–32px chat scale.</span>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-4 border-t border-[#1d2b1d] bg-[#121713] p-4 xl:border-t-0 xl:border-l">
          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg border border-[#263827] bg-[#171f18] px-3 py-2.5">
            <div>
              <span className="block text-xs font-medium text-white">Auto-Trim Padding</span>
              <span className="block text-[11px] text-[#8fa191]">Makes emotes fill chat larger</span>
            </div>
            <input
              id="kick-autotrim"
              type="checkbox"
              checked={autoTrim}
              onChange={(e) => setAutoTrim(e.target.checked)}
              className="h-4 w-4 accent-[#53fc18]"
            />
          </label>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="kick-pad" className="text-[#cbd5e1]">
                Safe Margin
              </label>
              <span className="font-mono text-[#98a2b3]">{paddingPct}%</span>
            </div>
            <input
              id="kick-pad"
              type="range"
              min={0}
              max={20}
              value={paddingPct}
              onChange={(e) => setPaddingPct(Number(e.target.value))}
              style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
              className="studio-slider mt-2 w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="kick-zoom" className="text-[#cbd5e1]">
                Crop Zoom
              </label>
              <span className="font-mono text-[#98a2b3]">{zoom.toFixed(2)}×</span>
            </div>
            <input
              id="kick-zoom"
              type="range"
              min={0.6}
              max={2.4}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
              className="studio-slider mt-2 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="kick-pan-x" className="text-[11px] text-[#98a2b3]">
                Offset X ({panX}%)
              </label>
              <input
                id="kick-pan-x"
                type="range"
                min={-50}
                max={50}
                value={panX}
                onChange={(e) => setPanX(Number(e.target.value))}
                style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <label htmlFor="kick-pan-y" className="text-[11px] text-[#98a2b3]">
                Offset Y ({panY}%)
              </label>
              <input
                id="kick-pan-y"
                type="range"
                min={-50}
                max={50}
                value={panY}
                onChange={(e) => setPanY(Number(e.target.value))}
                style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
          </div>

          {isGif && (
            <div className="space-y-3 border-t border-[#223222] pt-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#86efac]">
                Animated GIF Optimizer
              </p>
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="kick-gif-colors" className="text-[#cbd5e1]">
                    Color Palette
                  </label>
                  <span className="font-mono text-[#98a2b3]">{gifColors}</span>
                </div>
                <input
                  id="kick-gif-colors"
                  type="range"
                  min={32}
                  max={256}
                  step={16}
                  value={gifColors}
                  onChange={(e) => setGifColors(Number(e.target.value))}
                  style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
                  className="studio-slider mt-1.5 w-full"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="kick-gif-fps" className="text-[#cbd5e1]">
                    Frame Keep Rate
                  </label>
                  <span className="font-mono text-[#98a2b3]">{Math.round(gifFpsScale * 100)}%</span>
                </div>
                <input
                  id="kick-gif-fps"
                  type="range"
                  min={0.3}
                  max={1}
                  step={0.05}
                  value={gifFpsScale}
                  onChange={(e) => setGifFpsScale(Number(e.target.value))}
                  style={{ "--slider-accent": "#53fc18" } as React.CSSProperties}
                  className="studio-slider mt-1.5 w-full"
                />
              </div>
            </div>
          )}

          <button
            id="kick-download-btn"
            type="button"
            disabled={!outUrl || processing}
            onClick={handleDownload}
            className="mt-auto flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#53fc18] px-4 text-xs font-bold text-[#091107] transition-colors hover:bg-[#70ff3c] disabled:opacity-35"
          >
            {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {processing ? "Encoding…" : `Download 500×500 ${isGif ? "GIF" : "PNG"}`}
          </button>
        </aside>
      </div>

      <div className="rounded-b-xl border-t border-[#1d2b1d] bg-[#0c0f0d] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="kick-status">{status}</span>
      </div>
    </section>
  );
}
