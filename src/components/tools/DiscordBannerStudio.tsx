"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, EyeOff, Image as ImageIcon, Loader2, Move, RotateCcw, Upload } from "lucide-react";
import { formatBytes } from "@/lib/image-metrics";
import type { DecodedGifFrame } from "@/lib/gif-pipeline";

type BannerPresetId = "server" | "profile" | "nitroGlobal" | "invite";

interface BannerPreset {
  id: BannerPresetId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  ratio: string;
  perk: string;
}

const PRESETS: BannerPreset[] = [
  { id: "server", label: "Server Banner", shortLabel: "Server", width: 960, height: 540, ratio: "16:9", perk: "Boost Lvl 2" },
  { id: "profile", label: "Per-Server Profile", shortLabel: "600×240", width: 600, height: 240, ratio: "5:2", perk: "Discord Nitro" },
  { id: "nitroGlobal", label: "Global Nitro Profile", shortLabel: "680×240", width: 680, height: 240, ratio: "17:6", perk: "Discord Nitro" },
  { id: "invite", label: "Invite Splash", shortLabel: "Invite", width: 1920, height: 1080, ratio: "16:9", perk: "Boost Lvl 1" },
];

type BannerExportFormat = "image/png" | "image/jpeg" | "image/gif";

export function DiscordBannerStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const srcImgRef = useRef<HTMLImageElement | null>(null);
  const gifFramesRef = useRef<DecodedGifFrame[] | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const imgDomRef = useRef<HTMLImageElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);

  // Zero-setState GPU transform refs during pointer drag!
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const imgSizeRef = useRef({ w: 1600, h: 900 });
  const presetRef = useRef<BannerPreset>(PRESETS[1]);
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const rafRef = useRef<number | null>(null);

  const [presetId, setPresetId] = useState<BannerPresetId>("profile");
  const [hasMedia, setHasMedia] = useState(false);
  const [isGifSource, setIsGifSource] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 1600, h: 900 });
  const [panDisplay, setPanDisplay] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [showOverlay, setShowOverlay] = useState(true);
  const [exportFmt, setExportFmt] = useState<BannerExportFormat>("image/png");
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState("discord-banner");
  const [exportBusy, setExportBusy] = useState(false);
  const [status, setStatus] = useState("Load a landscape image or animated GIF to frame inside Discord's overlap guides.");

  const preset = PRESETS.find((p) => p.id === presetId)!;

  useEffect(() => {
    presetRef.current = preset;
  }, [preset]);
  useEffect(() => {
    imgSizeRef.current = imgSize;
  }, [imgSize]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const computeCropFor = (srcW: number, srcH: number, targetW: number, targetH: number, z: number, px: number, py: number) => {
    const targetAspect = targetW / targetH;
    const srcAspect = srcW / srcH;
    let baseW: number;
    let baseH: number;
    if (srcAspect > targetAspect) {
      baseH = srcH;
      baseW = srcH * targetAspect;
    } else {
      baseW = srcW;
      baseH = srcW / targetAspect;
    }
    const sw = baseW / z;
    const sh = baseH / z;
    const maxOffsetX = Math.max(0, (srcW - sw) / 2);
    const maxOffsetY = Math.max(0, (srcH - sh) / 2);
    const cx = srcW / 2 - (px / 100) * Math.max(sw * 0.5, maxOffsetX);
    const cy = srcH / 2 - (py / 100) * Math.max(sh * 0.5, maxOffsetY);
    return { sx: cx - sw / 2, sy: cy - sh / 2, sw, sh };
  };

  // GPU-accelerated transform update via translate3d + scale inside rAF
  const applyImgTransformDom = useCallback(() => {
    const img = imgDomRef.current;
    const frame = frameRef.current;
    if (!img || !frame) return;
    const p = presetRef.current;
    const { w, h } = imgSizeRef.current;
    const crop = computeCropFor(w, h, p.width, p.height, zoomRef.current, panRef.current.x, panRef.current.y);
    const fw = frame.clientWidth || p.width;
    const fh = frame.clientHeight || p.height;
    const widthPx = (w / crop.sw) * fw;
    const tx = -(crop.sx / crop.sw) * fw;
    const ty = -(crop.sy / crop.sh) * fh;
    img.style.width = `${widthPx}px`;
    img.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  }, []);

  const scheduleTransform = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      applyImgTransformDom();
    });
  }, [applyImgTransformDom]);

  useEffect(() => {
    if (hasMedia) scheduleTransform();
  }, [hasMedia, presetId, zoom, panDisplay, scheduleTransform]);

  useEffect(() => {
    const onResize = () => scheduleTransform();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, [scheduleTransform]);

  const loadStatic = (url: string, name: string, isBlob = false) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
      if (isBlob) previewUrlRef.current = url;
      srcImgRef.current = img;
      gifFramesRef.current = null;
      panRef.current = { x: 0, y: 0 };
      zoomRef.current = 1;
      imgSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
      setPreviewSrc(url);
      setIsGifSource(false);
      setExportFmt("image/png");
      setPanDisplay({ x: 0, y: 0 });
      setZoom(1);
      setFileName(name.replace(/\.[^.]+$/, "") || "discord-banner");
      setHasMedia(true);
      setStatus(`Loaded ${img.naturalWidth}×${img.naturalHeight}px image. Drag smoothly to clear Discord's overlap zones.`);
      requestAnimationFrame(() => applyImgTransformDom());
    };
    img.onerror = () => setStatus("Failed to decode image.");
    img.src = url;
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) {
      setExportBusy(true);
      setStatus("Decoding animated GIF locally…");
      try {
        const buf = await file.arrayBuffer();
        const { decodeGifToFrames } = await import("@/lib/gif-pipeline");
        const decoded = await decodeGifToFrames(buf);
        gifFramesRef.current = decoded.frames;
        const blobUrl = URL.createObjectURL(file);
        if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = blobUrl;
        panRef.current = { x: 0, y: 0 };
        zoomRef.current = 1;
        imgSizeRef.current = { w: decoded.width, h: decoded.height };
        setImgSize({ w: decoded.width, h: decoded.height });
        setPreviewSrc(blobUrl);
        setIsGifSource(true);
        setExportFmt("image/gif");
        setPanDisplay({ x: 0, y: 0 });
        setZoom(1);
        setFileName(file.name.replace(/\.[^.]+$/, "") || "discord-banner");
        setHasMedia(true);
        setStatus(`Loaded animated GIF (${decoded.width}×${decoded.height}, ${decoded.frames.length} frames).`);
      } finally {
        setExportBusy(false);
      }
      return;
    }
    const url = URL.createObjectURL(file);
    loadStatic(url, file.name, true);
  };

  const handleExport = async () => {
    if (!hasMedia) return;
    setExportBusy(true);
    try {
      const crop = computeCropFor(
        imgSizeRef.current.w,
        imgSizeRef.current.h,
        preset.width,
        preset.height,
        zoomRef.current,
        panRef.current.x,
        panRef.current.y
      );

      if (exportFmt === "image/gif" && gifFramesRef.current) {
        const { encodeFramesToGif } = await import("@/lib/gif-pipeline");
        const targetW = preset.id === "invite" ? 960 : preset.width;
        const targetH = preset.id === "invite" ? 540 : preset.height;
        const enc = await encodeFramesToGif(gifFramesRef.current, {
          targetWidth: targetW,
          targetHeight: targetH,
          fpsScale: 0.75,
          maxColors: 96,
          crop,
        });
        const a = document.createElement("a");
        a.href = enc.url;
        a.download = `${fileName}_${preset.id}_${targetW}x${targetH}.gif`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(enc.url), 4000);
        setStatus(`Exported animated GIF (${targetW}×${targetH}, ${formatBytes(enc.bytes)}).`);
        return;
      }

      const canvas = document.createElement("canvas");
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#111216";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const sourceEl = isGifSource && gifFramesRef.current ? gifFramesRef.current[0].canvas : srcImgRef.current;
      if (sourceEl) {
        ctx.drawImage(sourceEl, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, preset.width, preset.height);
      }

      const actualMime = exportFmt === "image/gif" ? "image/png" : exportFmt;
      const ext = actualMime === "image/jpeg" ? "jpg" : "png";
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), actualMime, 0.93)
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileName}_${preset.id}_${preset.width}x${preset.height}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(`Exported ${preset.width}×${preset.height} ${ext.toUpperCase()} (${formatBytes(blob.size)}).`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExportBusy(false);
    }
  };

  const isProfilePreset = presetId === "profile" || presetId === "nitroGlobal";

  return (
    <section
      aria-label="Discord Banner Safe-Zone Studio"
      className="rounded-xl border border-[#282d47] bg-[#10121a] overflow-x-clip"
    >
      {/* Sticky Quick-Action Preset Bar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#222740] bg-[#151824] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            id="banner-upload-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#343b5c] bg-[#1e2336] px-3.5 text-xs font-medium text-white hover:bg-[#272e47]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Banner
          </button>
          <button
            id="banner-sample-btn"
            type="button"
            onClick={() => loadStatic("/samples/discord-arena.jpg", "esports-arena-banner", false)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#5865f2] bg-[#5865f2]/20 px-3.5 text-xs font-medium text-[#c9cfff] hover:bg-[#5865f2]/30"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          <button
            type="button"
            disabled={!hasMedia}
            onClick={() => {
              panRef.current = { x: 0, y: 0 };
              zoomRef.current = 1;
              setPanDisplay({ x: 0, y: 0 });
              setZoom(1);
              scheduleTransform();
            }}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#2f354e] bg-[#191d2b] px-3 text-xs text-[#cbd5e1] hover:bg-[#23293d] disabled:opacity-35"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-md border border-[#2e3452] bg-[#0f1119] p-0.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                id={`banner-preset-${p.id}`}
                type="button"
                onClick={() => {
                  panRef.current = { x: 0, y: 0 };
                  setPanDisplay({ x: 0, y: 0 });
                  setPresetId(p.id);
                }}
                className={`min-h-[40px] rounded px-2.5 text-xs font-medium transition-colors ${
                  presetId === p.id ? "bg-[#5865f2] text-white" : "text-[#9da5bf] hover:text-white"
                }`}
              >
                {p.shortLabel}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!hasMedia || exportBusy}
            onClick={() => void handleExport()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#5865f2] px-3.5 text-xs font-semibold text-white hover:bg-[#6a76ff] disabled:opacity-35"
          >
            <Download className="h-3.5 w-3.5" />
            Export
          </button>
        </div>
      </div>

      {/* Main Viewport + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px]">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleFile(e.dataTransfer.files?.[0]);
          }}
          className="flex flex-col items-center justify-center bg-[#0c0e14] p-5 sm:p-8 min-h-[380px]"
        >
          <div
            ref={frameRef}
            id="banner-crop-frame"
            onPointerDown={(e) => {
              if (!hasMedia) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = {
                sx: e.clientX,
                sy: e.clientY,
                px: panRef.current.x,
                py: panRef.current.y,
              };
            }}
            // ZERO React setState inside onPointerMove — 60fps GPU translate3d!
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = ((e.clientX - dragRef.current.sx) / e.currentTarget.clientWidth) * 140;
              const dy = ((e.clientY - dragRef.current.sy) / e.currentTarget.clientHeight) * 140;
              panRef.current = {
                x: Math.max(-100, Math.min(100, dragRef.current.px + dx)),
                y: Math.max(-100, Math.min(100, dragRef.current.py + dy)),
              };
              scheduleTransform();
            }}
            onPointerUp={() => {
              if (dragRef.current) {
                setPanDisplay({
                  x: Math.round(panRef.current.x),
                  y: Math.round(panRef.current.y),
                });
              }
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
            style={{ aspectRatio: `${preset.width} / ${preset.height}` }}
            className="relative w-full max-w-[780px] overflow-hidden rounded-lg border border-[#3a4263] bg-[#161925] shadow-md select-none touch-none cursor-grab active:cursor-grabbing"
          >
            {hasMedia && previewSrc ? (
              <img
                ref={imgDomRef}
                src={previewSrc}
                width={imgSize.w}
                height={imgSize.h}
                alt="Discord banner crop preview"
                draggable={false}
                onLoad={() => applyImgTransformDom()}
                style={{ maxWidth: "none", transform: "translate3d(0px, 0px, 0)" }}
                className="pointer-events-none absolute top-0 left-0 h-auto will-change-transform"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                <Move className="h-7 w-7 text-[#5865f2]" />
                <p className="mt-2.5 text-sm font-medium text-white">
                  {preset.label}: {preset.width}×{preset.height}px ({preset.ratio})
                </p>
                <p className="mt-1 text-xs text-[#98a2b3]">
                  Drop artwork here or click Load Sample Image to drag-position inside safe zones.
                </p>
              </div>
            )}

            {showOverlay && isProfilePreset && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute -bottom-[22%] left-[4%] h-[62%] aspect-square rounded-full border-[6px] border-[#111214] bg-[#232428]/90 shadow-lg flex items-center justify-center">
                  <span className="font-mono text-[10px] text-[#cfd6e4] mb-4">AVATAR</span>
                  <span className="absolute bottom-[16%] right-[10%] h-[22%] aspect-square rounded-full border-[3px] border-[#111214] bg-[#23a55a]" />
                </div>
                <div className="absolute top-2.5 right-3 rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] text-[#e2e8f0]">
                  Keep bottom-left 140px clear
                </div>
              </div>
            )}

            {showOverlay && presetId === "server" && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-x-0 top-0 flex h-[24%] items-center justify-between bg-gradient-to-b from-black/80 via-black/45 to-transparent px-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-4 w-4 rounded bg-[#5865f2]" />
                    <span className="text-xs font-semibold text-white">Apex Esports HQ</span>
                  </div>
                  <span className="text-[11px] font-medium text-white/80">▾</span>
                </div>
                <div className="absolute inset-x-[6%] top-[27%] bottom-[10%] rounded border border-dashed border-emerald-400/70">
                  <span className="absolute bottom-1.5 right-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                    SAFE TEXT ZONE
                  </span>
                </div>
              </div>
            )}

            {showOverlay && presetId === "invite" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                <div className="w-[54%] max-w-[320px] rounded-xl border border-white/20 bg-[#2b2d31]/85 p-4 text-center">
                  <div className="mx-auto h-10 w-10 rounded-xl bg-[#5865f2]/90" />
                  <p className="mt-2 text-xs font-bold text-white">Server Invite Card</p>
                  <p className="text-[10px] text-[#cbd5e1]">Center gets covered by join modal</p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#98a2b3]">
            <span>Preset: <strong className="text-white">{preset.width}×{preset.height}px</strong></span>
            <span>Aspect: <strong className="text-white">{preset.ratio}</strong></span>
            <span>Unlock: <strong className="text-[#a5b4fc]">{preset.perk}</strong></span>
          </div>
        </div>

        <aside className="flex flex-col gap-4 border-t border-[#222740] bg-[#141724] p-4 lg:border-t-0 lg:border-l">
          <button
            id="banner-overlay-toggle"
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`flex min-h-[44px] items-center justify-between rounded-md border px-3 text-xs font-medium transition-colors ${
              showOverlay
                ? "border-[#5865f2] bg-[#5865f2]/20 text-white"
                : "border-[#2e344f] bg-[#1a1f30] text-[#9ca5b8]"
            }`}
          >
            <span className="flex items-center gap-2">
              {showOverlay ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              Overlap Safe-Zone Guide
            </span>
            <span className="font-mono text-[10px]">{showOverlay ? "ON" : "OFF"}</span>
          </button>

          <div>
            <div className="flex justify-between text-xs">
              <label htmlFor="banner-zoom" className="text-[#cbd5e1]">
                Scale / Zoom
              </label>
              <span className="font-mono text-[#98a2b3]">{zoom.toFixed(2)}×</span>
            </div>
            <input
              id="banner-zoom"
              type="range"
              min={1}
              max={2.6}
              step={0.05}
              value={zoom}
              onChange={(e) => {
                const z = Number(e.target.value);
                zoomRef.current = z;
                setZoom(z);
                scheduleTransform();
              }}
              style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
              className="studio-slider mt-2 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="banner-pan-x" className="text-[11px] text-[#98a2b3]">
                Pan X ({panDisplay.x})
              </label>
              <input
                id="banner-pan-x"
                type="range"
                min={-100}
                max={100}
                value={panDisplay.x}
                onChange={(e) => {
                  const x = Number(e.target.value);
                  panRef.current = { ...panRef.current, x };
                  setPanDisplay((p) => ({ ...p, x }));
                  scheduleTransform();
                }}
                style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <label htmlFor="banner-pan-y" className="text-[11px] text-[#98a2b3]">
                Pan Y ({panDisplay.y})
              </label>
              <input
                id="banner-pan-y"
                type="range"
                min={-100}
                max={100}
                value={panDisplay.y}
                onChange={(e) => {
                  const y = Number(e.target.value);
                  panRef.current = { ...panRef.current, y };
                  setPanDisplay((p) => ({ ...p, y }));
                  scheduleTransform();
                }}
                style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              panRef.current = { x: 0, y: 0 };
              zoomRef.current = 1;
              setPanDisplay({ x: 0, y: 0 });
              setZoom(1);
              scheduleTransform();
            }}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#2d334c] bg-[#1a1f30] text-xs text-[#cbd5e1] hover:bg-[#232a40]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Framing
          </button>

          <div className="mt-auto space-y-2 border-t border-[#222740] pt-4">
            <label htmlFor="banner-format" className="block text-[11px] font-semibold uppercase tracking-wider text-[#98a2b3]">
              Output Format
            </label>
            <select
              id="banner-format"
              value={exportFmt}
              onChange={(e) => setExportFmt(e.target.value as BannerExportFormat)}
              className="min-h-[44px] w-full rounded-md border border-[#2f3652] bg-[#1a1f30] px-2.5 text-xs text-white"
            >
              <option value="image/png">PNG (Crisp Logos &amp; Text)</option>
              <option value="image/jpeg">JPG (Smaller Photo File)</option>
              {isGifSource && <option value="image/gif">Animated GIF (Nitro / Lvl 3)</option>}
            </select>
            <button
              id="banner-download-btn"
              type="button"
              disabled={!hasMedia || exportBusy}
              onClick={() => void handleExport()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#5865f2] px-4 text-xs font-semibold text-white hover:bg-[#6a76ff] disabled:opacity-35"
            >
              {exportBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              {exportBusy ? "Rendering…" : `Export ${preset.width}×${preset.height}`}
            </button>
          </div>
        </aside>
      </div>

      <div className="rounded-b-xl border-t border-[#222740] bg-[#0c0e15] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="banner-status">{status}</span>
      </div>
    </section>
  );
}
