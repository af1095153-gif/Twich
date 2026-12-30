"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, EyeOff, Image as ImageIcon, Move, RotateCcw, Upload } from "lucide-react";
import { formatBytes } from "@/lib/image-metrics";
import type { DecodedGifFrame } from "@/lib/gif-pipeline";

type BannerPresetId = "server" | "profile" | "invite";

interface BannerPreset {
  id: BannerPresetId;
  label: string;
  width: number;
  height: number;
  ratio: string;
  perk: string;
}

const PRESETS: BannerPreset[] = [
  { id: "server", label: "Server Banner", width: 960, height: 540, ratio: "16:9", perk: "Boost Lvl 2" },
  { id: "profile", label: "Nitro Profile", width: 600, height: 240, ratio: "5:2", perk: "Discord Nitro" },
  { id: "invite", label: "Invite Splash", width: 1920, height: 1080, ratio: "16:9", perk: "Boost Lvl 1" },
];

type BannerExportFormat = "image/png" | "image/jpeg" | "image/gif";

export function DiscordBannerStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const srcImgRef = useRef<HTMLImageElement | null>(null);
  const gifFramesRef = useRef<DecodedGifFrame[] | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const dragRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);

  const [presetId, setPresetId] = useState<BannerPresetId>("profile");
  const [hasMedia, setHasMedia] = useState(false);
  const [isGifSource, setIsGifSource] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 1600, h: 900 });
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [showOverlay, setShowOverlay] = useState(true);
  const [exportFmt, setExportFmt] = useState<BannerExportFormat>("image/png");
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [fileName, setFileName] = useState("discord-banner");
  const [exportBusy, setExportBusy] = useState(false);
  const [status, setStatus] = useState("Load a landscape image or animated GIF to frame inside Discord's overlap guides.");

  const preset = PRESETS.find((p) => p.id === presetId)!;

  useEffect(() => {
    return () => {
      if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const loadStatic = (url: string, name: string, isBlob = false) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
      if (isBlob) previewUrlRef.current = url;
      srcImgRef.current = img;
      gifFramesRef.current = null;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight });
      setPreviewSrc(url);
      setIsGifSource(false);
      setExportFmt("image/png");
      setPan({ x: 0, y: 0 });
      setZoom(1);
      setFileName(name.replace(/\.[^.]+$/, "") || "discord-banner");
      setHasMedia(true);
      setStatus(`Loaded ${img.naturalWidth}×${img.naturalHeight}px image. Drag inside the frame to avoid overlap zones.`);
    };
    img.onerror = () => setStatus("Failed to decode image.");
    img.src = url;
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) {
      const buf = await file.arrayBuffer();
      const { decodeGifToFrames } = await import("@/lib/gif-pipeline");
      const decoded = await decodeGifToFrames(buf);
      gifFramesRef.current = decoded.frames;
      const blobUrl = URL.createObjectURL(file);
      if (previewUrlRef.current?.startsWith("blob:")) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = blobUrl;
      setImgSize({ w: decoded.width, h: decoded.height });
      setPreviewSrc(blobUrl);
      setIsGifSource(true);
      setExportFmt("image/gif");
      setPan({ x: 0, y: 0 });
      setZoom(1);
      setFileName(file.name.replace(/\.[^.]+$/, "") || "discord-banner");
      setHasMedia(true);
      setStatus(`Loaded animated GIF (${decoded.width}×${decoded.height}, ${decoded.frames.length} frames).`);
      return;
    }
    const url = URL.createObjectURL(file);
    loadStatic(url, file.name, true);
  };

  const handleLoadSample = () => {
    loadStatic("/samples/discord-arena.jpg", "esports-arena-banner", false);
  };

  // Compute crop source rectangle matching CSS object-cover + pan/zoom
  const getSourceCrop = useCallback(() => {
    const srcW = imgSize.w;
    const srcH = imgSize.h;
    const targetAspect = preset.width / preset.height;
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

    const sw = baseW / zoom;
    const sh = baseH / zoom;
    const maxOffsetX = Math.max(0, (srcW - sw) / 2);
    const maxOffsetY = Math.max(0, (srcH - sh) / 2);
    const cx = srcW / 2 - (pan.x / 100) * Math.max(sw * 0.5, maxOffsetX);
    const cy = srcH / 2 - (pan.y / 100) * Math.max(sh * 0.5, maxOffsetY);

    return { sx: cx - sw / 2, sy: cy - sh / 2, sw, sh };
  }, [imgSize, preset.width, preset.height, zoom, pan]);

  const handleExport = async () => {
    if (!hasMedia) return;
    setExportBusy(true);
    try {
      const crop = getSourceCrop();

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

  // Compute CSS preview background transform cleanly matching getSourceCrop()
  const crop = getSourceCrop();
  const imgWidthPct = (imgSize.w / crop.sw) * 100;
  const imgLeftPct = -(crop.sx / crop.sw) * 100;
  const imgTopPct = -(crop.sy / crop.sh) * 100;

  return (
    <section
      aria-label="Discord Banner Safe-Zone Studio"
      className="rounded-xl border border-[#282d47] bg-[#10121a] overflow-hidden"
    >
      {/* Preset Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222740] bg-[#151824] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-[#343b5c] bg-[#1e2336] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#272e47]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Banner
          </button>
          <button
            id="banner-sample-btn"
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#5865f2] bg-[#5865f2]/20 px-3 py-1.5 text-xs font-medium text-[#c9cfff] hover:bg-[#5865f2]/30"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
        </div>

        <div className="flex flex-wrap rounded-md border border-[#2e3452] bg-[#0f1119] p-0.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              id={`banner-preset-${p.id}`}
              type="button"
              onClick={() => {
                setPresetId(p.id);
                setPan({ x: 0, y: 0 });
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                presetId === p.id ? "bg-[#5865f2] text-white" : "text-[#9da5bf] hover:text-white"
              }`}
            >
              {p.label} ({p.width}×{p.height})
            </button>
          ))}
        </div>
      </div>

      {/* Main Viewport + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px]">
        <div className="flex flex-col items-center justify-center bg-[#0c0e14] p-5 sm:p-8 min-h-[380px]">
          <div
            id="banner-crop-frame"
            onPointerDown={(e) => {
              if (!hasMedia) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              dragRef.current = { sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = ((e.clientX - dragRef.current.sx) / e.currentTarget.clientWidth) * 140;
              const dy = ((e.clientY - dragRef.current.sy) / e.currentTarget.clientHeight) * 140;
              setPan({
                x: Math.max(-100, Math.min(100, dragRef.current.px + dx)),
                y: Math.max(-100, Math.min(100, dragRef.current.py + dy)),
              });
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
            style={{ aspectRatio: `${preset.width} / ${preset.height}` }}
            className="relative w-full max-w-[780px] overflow-hidden rounded-lg border border-[#3a4263] bg-[#161925] shadow-2xl select-none touch-none cursor-grab active:cursor-grabbing"
          >
            {hasMedia && previewSrc ? (
              <img
                src={previewSrc}
                alt="Discord banner crop preview"
                draggable={false}
                style={{
                  width: `${imgWidthPct}%`,
                  maxWidth: "none",
                  left: `${imgLeftPct}%`,
                  top: `${imgTopPct}%`,
                }}
                className="pointer-events-none absolute h-auto"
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

            {/* Authentic Platform Overlap Guides */}
            {showOverlay && presetId === "profile" && (
              <div className="pointer-events-none absolute inset-0">
                {/* Circular avatar cutout + status dot bottom-left */}
                <div className="absolute -bottom-[22%] left-[4%] h-[62%] aspect-square rounded-full border-[6px] border-[#111214] bg-[#232428]/90 shadow-lg flex items-center justify-center">
                  <span className="font-mono text-[10px] text-[#cfd6e4] mb-4">AVATAR</span>
                  <span className="absolute bottom-[16%] right-[10%] h-[22%] aspect-square rounded-full border-[3px] border-[#111214] bg-[#23a55a]" />
                </div>
                <div className="absolute top-2.5 right-3 rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] text-[#e2e8f0]">
                  Keep bottom-left clear
                </div>
              </div>
            )}

            {showOverlay && presetId === "server" && (
              <div className="pointer-events-none absolute inset-0">
                {/* Server title header gradient bar */}
                <div className="absolute inset-x-0 top-0 flex h-[24%] items-center justify-between bg-gradient-to-b from-black/80 via-black/45 to-transparent px-4">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-4 w-4 rounded bg-[#5865f2]" />
                    <span className="text-xs font-semibold text-white">Apex Esports HQ</span>
                  </div>
                  <span className="text-[11px] font-medium text-white/80">▾</span>
                </div>
                {/* Safe-zone rectangle outline */}
                <div className="absolute inset-x-[6%] top-[27%] bottom-[10%] rounded border border-dashed border-emerald-400/70">
                  <span className="absolute bottom-1.5 right-2 rounded bg-black/70 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                    SAFE TEXT ZONE
                  </span>
                </div>
              </div>
            )}

            {showOverlay && presetId === "invite" && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
                <div className="w-[54%] max-w-[320px] rounded-xl border border-white/20 bg-[#2b2d31]/85 p-4 text-center backdrop-blur-xs">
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

        {/* Controls Sidebar */}
        <aside className="flex flex-col gap-4 border-t border-[#222740] bg-[#141724] p-4 lg:border-t-0 lg:border-l">
          <button
            id="banner-overlay-toggle"
            type="button"
            onClick={() => setShowOverlay((v) => !v)}
            className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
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
              onChange={(e) => setZoom(Number(e.target.value))}
              style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
              className="studio-slider mt-2 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="banner-pan-x" className="text-[11px] text-[#98a2b3]">
                Pan X ({Math.round(pan.x)})
              </label>
              <input
                id="banner-pan-x"
                type="range"
                min={-100}
                max={100}
                value={pan.x}
                onChange={(e) => setPan((p) => ({ ...p, x: Number(e.target.value) }))}
                style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
            <div>
              <label htmlFor="banner-pan-y" className="text-[11px] text-[#98a2b3]">
                Pan Y ({Math.round(pan.y)})
              </label>
              <input
                id="banner-pan-y"
                type="range"
                min={-100}
                max={100}
                value={pan.y}
                onChange={(e) => setPan((p) => ({ ...p, y: Number(e.target.value) }))}
                style={{ "--slider-accent": "#5865f2" } as React.CSSProperties}
                className="studio-slider mt-1.5 w-full"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPan({ x: 0, y: 0 });
              setZoom(1);
            }}
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#2d334c] bg-[#1a1f30] py-1.5 text-xs text-[#cbd5e1] hover:bg-[#232a40]"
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
              className="w-full rounded-md border border-[#2f3652] bg-[#1a1f30] px-2.5 py-2 text-xs text-white"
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
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#5865f2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#6a76ff] disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" />
              {exportBusy ? "Rendering…" : `Export ${preset.width}×${preset.height}`}
            </button>
          </div>
        </aside>
      </div>

      <div className="border-t border-[#222740] bg-[#0c0e15] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="banner-status">{status}</span>
      </div>
    </section>
  );
}
