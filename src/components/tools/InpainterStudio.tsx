"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Brush,
  Eraser,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Move,
  Download,
  Upload,
  Sparkles,
  RotateCcw,
  SplitSquareHorizontal,
  Image as ImageIcon,
} from "lucide-react";
import type { InpaintWorkerResponse } from "@/workers/inpaint.worker";

const MAX_WORKING_DIM = 960;

type ToolMode = "brush" | "eraser" | "pan";
type ExportFormat = "image/png" | "image/webp" | "image/jpeg";

export function InpainterStudio() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);

  // Offscreen canonical canvases (working resolution)
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const workingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Visible interactive canvas
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Undo/Redo snapshots of working image data
  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef(-1);

  const [hasImage, setHasImage] = useState(false);
  const [imgSize, setImgSize] = useState({ w: 0, h: 0 });
  const [fileName, setFileName] = useState("cleaned-photo");
  const [tool, setTool] = useState<ToolMode>("brush");
  const [brushSize, setBrushSize] = useState(28);
  const [radius, setRadius] = useState(5);
  const [dilatePx, setDilatePx] = useState(2);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [maskHasStrokes, setMaskHasStrokes] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [hasResult, setHasResult] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/png");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Drop an image or load the sample beach photo to start.");

  const drawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const draggingSplitRef = useRef(false);

  // Render working canvas + mask overlay (or split comparison) to visible canvas
  const renderDisplay = useCallback(() => {
    const disp = displayCanvasRef.current;
    const work = workingCanvasRef.current;
    const orig = originalCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!disp || !work || !orig || !mask) return;
    if (disp.width !== work.width || disp.height !== work.height) {
      disp.width = work.width;
      disp.height = work.height;
    }
    const ctx = disp.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, disp.width, disp.height);
    if (compareMode && hasResult) {
      const splitX = Math.round((disp.width * splitPct) / 100);
      // Left side = Original
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, disp.height);
      ctx.clip();
      ctx.drawImage(orig, 0, 0);
      ctx.restore();
      // Right side = Inpainted result
      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, disp.width - splitX, disp.height);
      ctx.clip();
      ctx.drawImage(work, 0, 0);
      ctx.restore();
      // Crisp divider line
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(splitX - 1, 0, 2, disp.height);
    } else {
      ctx.drawImage(work, 0, 0);
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.drawImage(mask, 0, 0);
      ctx.restore();
    }
  }, [compareMode, hasResult, splitPct]);

  useEffect(() => {
    renderDisplay();
  }, [renderDisplay]);

  const syncUndoFlags = () => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const loadHtmlImage = useCallback(
    (img: HTMLImageElement, name: string) => {
      const scale = Math.min(1, MAX_WORKING_DIM / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const orig = document.createElement("canvas");
      orig.width = w;
      orig.height = h;
      orig.getContext("2d")!.drawImage(img, 0, 0, w, h);

      const work = document.createElement("canvas");
      work.width = w;
      work.height = h;
      const wCtx = work.getContext("2d", { willReadFrequently: true })!;
      wCtx.drawImage(orig, 0, 0);

      const mask = document.createElement("canvas");
      mask.width = w;
      mask.height = h;

      originalCanvasRef.current = orig;
      workingCanvasRef.current = work;
      maskCanvasRef.current = mask;

      historyRef.current = [wCtx.getImageData(0, 0, w, h)];
      historyIdxRef.current = 0;
      syncUndoFlags();

      setImgSize({ w, h });
      setFileName(name.replace(/\.[^.]+$/, "") || "cleaned-photo");
      setHasImage(true);
      setHasResult(false);
      setCompareMode(false);
      setMaskHasStrokes(false);
      setElapsedMs(null);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setStatusMsg("Paint over the object or watermark you want to erase, then click Run Inpaint.");

      requestAnimationFrame(() => renderDisplay());
    },
    [renderDisplay]
  );

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatusMsg("Please select a PNG, JPG, or WebP image file.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      loadHtmlImage(img, file.name);
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setStatusMsg("Could not decode that image file.");
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const handleLoadSample = useCallback(() => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => loadHtmlImage(img, "beach-buoy-sample");
    img.onerror = () => setStatusMsg("Sample image failed to load.");
    img.src = "/samples/inpaint-beach.jpg";
  }, [loadHtmlImage]);

  // Terminate worker on unmount
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const clearMask = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    mask.getContext("2d")!.clearRect(0, 0, mask.width, mask.height);
    setMaskHasStrokes(false);
    renderDisplay();
  }, [renderDisplay]);

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = historyRef.current[historyIdxRef.current];
    workingCanvasRef.current?.getContext("2d")!.putImageData(snap, 0, 0);
    syncUndoFlags();
    setHasResult(historyIdxRef.current > 0);
    if (historyIdxRef.current === 0) setCompareMode(false);
    renderDisplay();
  }, [renderDisplay]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = historyRef.current[historyIdxRef.current];
    workingCanvasRef.current?.getContext("2d")!.putImageData(snap, 0, 0);
    syncUndoFlags();
    setHasResult(true);
    renderDisplay();
  }, [renderDisplay]);

  // Keyboard shortcuts Ctrl+Z / Ctrl+Shift+Z / [ / ]
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.key === "[") {
        setBrushSize((s) => Math.max(6, s - 4));
      } else if (e.key === "]") {
        setBrushSize((s) => Math.min(120, s + 4));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const disp = displayCanvasRef.current!;
    const rect = disp.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * disp.width;
    const y = ((e.clientY - rect.top) / rect.height) * disp.height;
    return { x, y };
  };

  const paintStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext("2d")!;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brushSize;
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#e11d48";
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    if (tool === "brush") setMaskHasStrokes(true);
    renderDisplay();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hasImage || processing) return;
    if (compareMode && hasResult) {
      draggingSplitRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      setSplitPct(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "pan") {
      panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      return;
    }
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;
    paintStroke(pt, pt);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingSplitRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      setSplitPct(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
      return;
    }
    if (tool === "pan" && panStartRef.current) {
      setPan({
        x: panStartRef.current.px + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.py + (e.clientY - panStartRef.current.y),
      });
      return;
    }
    if (!drawingRef.current || !lastPtRef.current) return;
    const pt = getCanvasPoint(e);
    paintStroke(lastPtRef.current, pt);
    lastPtRef.current = pt;
  };

  const onPointerUp = () => {
    drawingRef.current = false;
    lastPtRef.current = null;
    panStartRef.current = null;
    draggingSplitRef.current = false;
  };

  const runInpaint = useCallback(() => {
    const work = workingCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!work || !mask || processing) return;

    const w = work.width;
    const h = work.height;
    const wCtx = work.getContext("2d", { willReadFrequently: true })!;
    const mCtx = mask.getContext("2d", { willReadFrequently: true })!;
    const imgData = wCtx.getImageData(0, 0, w, h);
    const maskRgba = mCtx.getImageData(0, 0, w, h).data;

    const binaryMask = new Uint8Array(w * h);
    let painted = 0;
    for (let i = 0; i < w * h; i++) {
      if (maskRgba[i * 4 + 3] > 20) {
        binaryMask[i] = 1;
        painted++;
      }
    }

    if (painted === 0) {
      setStatusMsg("Paint a mask over the area to remove first (or click Auto-Mask Buoy on the sample).");
      return;
    }

    setProcessing(true);
    setProgress(5);
    setCompareMode(false);
    setStatusMsg("Running Fast-Marching inpainting in Web Worker…");

    const imageCopy = new Uint8ClampedArray(imgData.data);
    const id = ++reqIdRef.current;

    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("../../workers/inpaint.worker.ts", import.meta.url));
    }
    const worker = workerRef.current;

    worker.onmessage = (ev: MessageEvent<InpaintWorkerResponse>) => {
      const msg = ev.data;
      if (msg.id !== id) return;
      if (msg.type === "progress") {
        setProgress(msg.percent);
      } else if (msg.type === "done") {
        const outPixels = new Uint8ClampedArray(msg.imageBuffer);
        const nextImg = new ImageData(outPixels, w, h);
        wCtx.putImageData(nextImg, 0, 0);

        // Push to Undo stack (drop redo branch)
        historyRef.current = historyRef.current.slice(0, historyIdxRef.current + 1);
        historyRef.current.push(nextImg);
        if (historyRef.current.length > 15) historyRef.current.shift();
        historyIdxRef.current = historyRef.current.length - 1;
        syncUndoFlags();

        mCtx.clearRect(0, 0, w, h);
        setMaskHasStrokes(false);
        setProcessing(false);
        setProgress(100);
        setElapsedMs(msg.elapsedMs);
        setHasResult(true);
        setCompareMode(true);
        setSplitPct(50);
        setStatusMsg(`Removed masked area locally in ${msg.elapsedMs} ms. Drag the split slider to inspect.`);
        renderDisplay();
      } else if (msg.type === "error") {
        setProcessing(false);
        setStatusMsg(`Worker error: ${msg.message}`);
      }
    };

    worker.postMessage(
      {
        id,
        width: w,
        height: h,
        imageBuffer: imageCopy.buffer,
        maskBuffer: binaryMask.buffer,
        radius,
        dilatePx,
      },
      [imageCopy.buffer, binaryMask.buffer]
    );
  }, [processing, radius, dilatePx, renderDisplay]);

  // Quick demo action when user loads the beach buoy sample
  const autoMaskSampleBuoy = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext("2d")!;
    ctx.clearRect(0, 0, mask.width, mask.height);
    // Cover the bright red buoy + shadow sitting in lower-center of beach sample
    ctx.fillStyle = "#e11d48";
    ctx.beginPath();
    ctx.ellipse(
      mask.width * 0.495,
      mask.height * 0.695,
      mask.width * 0.085,
      mask.height * 0.115,
      -0.12,
      0,
      Math.PI * 2
    );
    ctx.fill();
    setMaskHasStrokes(true);
    setCompareMode(false);
    renderDisplay();
    setStatusMsg("Red buoy masked — click Run Inpaint to erase it locally.");
  }, [renderDisplay]);

  const handleDownload = () => {
    const work = workingCanvasRef.current;
    if (!work) return;
    const ext = exportFormat === "image/png" ? "png" : exportFormat === "image/webp" ? "webp" : "jpg";
    const dataUrl = work.toDataURL(exportFormat, exportFormat === "image/png" ? undefined : 0.92);
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${fileName}-inpainted.${ext}`;
    a.click();
  };

  return (
    <section
      aria-label="Image Inpainting Workspace"
      className="rounded-xl border border-[#262a37] bg-[#111319] overflow-hidden"
    >
      {/* Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#222633] bg-[#151821] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            id="inpaint-upload-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#343a4c] bg-[#1c202c] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#252b3b]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Photo
          </button>
          <button
            id="inpaint-sample-btn"
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#4c1d2a] bg-[#2a121a] px-3 py-1.5 text-xs font-medium text-[#fda4af] transition-colors hover:bg-[#3a1824]"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          {hasImage && fileName === "beach-buoy-sample" && (
            <button
              id="inpaint-automask-btn"
              type="button"
              onClick={autoMaskSampleBuoy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#394156] bg-[#181c26] px-2.5 py-1.5 text-xs font-medium text-[#e2e8f0] hover:bg-[#222836]"
            >
              Auto-Mask Buoy
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            id="inpaint-undo-btn"
            type="button"
            disabled={!canUndo || processing}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex items-center gap-1 rounded-md border border-[#2a2f3e] bg-[#191d27] px-2.5 py-1.5 text-xs text-[#cbd5e1] disabled:opacity-35 hover:bg-[#222736]"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            id="inpaint-redo-btn"
            type="button"
            disabled={!canRedo || processing}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="inline-flex items-center gap-1 rounded-md border border-[#2a2f3e] bg-[#191d27] px-2.5 py-1.5 text-xs text-[#cbd5e1] disabled:opacity-35 hover:bg-[#222736]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          {hasResult && (
            <button
              id="inpaint-compare-btn"
              type="button"
              onClick={() => setCompareMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                compareMode
                  ? "border-[#e11d48] bg-[#e11d48]/20 text-[#ffe4e6]"
                  : "border-[#2f3546] bg-[#191d27] text-[#cbd5e1] hover:bg-[#222736]"
              }`}
            >
              <SplitSquareHorizontal className="h-3.5 w-3.5" />
              {compareMode ? "Split Active" : "Compare"}
            </button>
          )}
        </div>
      </div>

      {/* Main Split Workspace: Canvas Viewport + Inspector Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px]">
        {/* Interactive Viewport */}
        <div
          ref={stageRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="relative flex min-h-[380px] sm:min-h-[480px] items-center justify-center overflow-hidden checker-bg p-4 select-none"
        >
          {!hasImage ? (
            <div className="max-w-sm rounded-xl border border-dashed border-[#3b4254] bg-[#101218]/90 p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#3d202a] bg-[#231219] text-[#fb7185]">
                <Brush className="h-5 w-5" />
              </div>
              <p className="mt-4 text-sm font-medium text-white">
                Drop any photo here to erase objects locally
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#98a2b3]">
                PNG, JPG, or WebP. Processing runs inside a Web Worker inside your browser
                tab — zero bytes leave your computer.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-md bg-[#e11d48] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#f43f5e]"
                >
                  Choose Image
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="rounded-md border border-[#373f53] bg-[#1a1f2b] px-3.5 py-2 text-xs font-medium text-[#e2e8f0] hover:bg-[#232a3a]"
                >
                  Load Sample Image
                </button>
              </div>
            </div>
          ) : (
            <div
              className="relative inline-flex max-w-full items-center justify-center"
              style={{
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transformOrigin: "center center",
              }}
            >
              <canvas
                ref={displayCanvasRef}
                id="inpaint-canvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                className={`max-h-[520px] max-w-full rounded border border-[#2f3546] shadow-2xl touch-none ${
                  compareMode && hasResult
                    ? "cursor-ew-resize"
                    : tool === "pan"
                      ? "cursor-grab active:cursor-grabbing"
                      : "cursor-crosshair"
                }`}
              />
              {compareMode && hasResult && (
                <>
                  <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">
                    Before
                  </span>
                  <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#e11d48]/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">
                    After
                  </span>
                </>
              )}
            </div>
          )}

          {/* Status overlay bar */}
          {processing && (
            <div className="absolute inset-x-4 bottom-4 rounded-lg border border-[#4c1d2a] bg-[#0e1015]/95 p-3">
              <div className="flex items-center justify-between text-xs text-[#ffe4e6]">
                <span>Fast-Marching Worker reconstructing masked pixels…</span>
                <span className="font-mono">{progress}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#252a38]">
                <div
                  className="h-full bg-[#e11d48] transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Controls Inspector */}
        <aside className="flex flex-col gap-5 border-t border-[#222633] bg-[#14171f] p-4 lg:border-t-0 lg:border-l">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#98a2b3]">
              Active Tool
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "brush", label: "Brush", icon: Brush },
                  { id: "eraser", label: "Erase", icon: Eraser },
                  { id: "pan", label: "Pan", icon: Move },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  id={`inpaint-tool-${id}`}
                  type="button"
                  onClick={() => {
                    setCompareMode(false);
                    setTool(id);
                  }}
                  className={`flex flex-col items-center gap-1 rounded-md border py-2 text-[11px] font-medium transition-colors ${
                    tool === id && !compareMode
                      ? "border-[#e11d48] bg-[#e11d48]/15 text-white"
                      : "border-[#2a3040] bg-[#191d28] text-[#9ca5b8] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="brush-size" className="text-[#cbd5e1]">
                  Brush Size
                </label>
                <span className="font-mono text-[#98a2b3]">{brushSize}px</span>
              </div>
              <input
                id="brush-size"
                type="range"
                min={6}
                max={120}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                style={{ "--slider-accent": "#e11d48" } as React.CSSProperties}
                className="studio-slider mt-2 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="patch-radius" className="text-[#cbd5e1]">
                  Telea Sampling Radius
                </label>
                <span className="font-mono text-[#98a2b3]">{radius}px</span>
              </div>
              <input
                id="patch-radius"
                type="range"
                min={2}
                max={10}
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                style={{ "--slider-accent": "#e11d48" } as React.CSSProperties}
                className="studio-slider mt-2 w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="mask-dilate" className="text-[#cbd5e1]">
                  Edge Halo Expansion
                </label>
                <span className="font-mono text-[#98a2b3]">{dilatePx}px</span>
              </div>
              <input
                id="mask-dilate"
                type="range"
                min={0}
                max={6}
                value={dilatePx}
                onChange={(e) => setDilatePx(Number(e.target.value))}
                style={{ "--slider-accent": "#e11d48" } as React.CSSProperties}
                className="studio-slider mt-2 w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#cbd5e1]">Viewport Zoom</span>
                <span className="font-mono text-[#98a2b3]">{Math.round(zoom * 100)}%</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="flex h-8 flex-1 items-center justify-center rounded border border-[#2a3040] bg-[#191d28] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="h-8 flex-1 rounded border border-[#2a3040] bg-[#191d28] font-mono text-[11px] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="flex h-8 flex-1 items-center justify-center rounded border border-[#2a3040] bg-[#191d28] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#222633] pt-4">
            <button
              id="inpaint-run-btn"
              type="button"
              disabled={!hasImage || !maskHasStrokes || processing}
              onClick={runInpaint}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#e11d48] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#f43f5e] disabled:cursor-not-allowed disabled:bg-[#3a2029] disabled:text-[#8b7179]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {processing ? `Reconstructing (${progress}%)` : "Run Inpaint"}
            </button>
            <button
              type="button"
              disabled={!maskHasStrokes || processing}
              onClick={clearMask}
              className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#2a3040] bg-[#191d28] px-3 py-2 text-xs text-[#cbd5e1] disabled:opacity-40 hover:bg-[#222838]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Painted Mask
            </button>
          </div>

          {compareMode && hasResult && (
            <div className="border-t border-[#222633] pt-4">
              <div className="flex justify-between text-xs">
                <label htmlFor="split-slider" className="text-[#cbd5e1]">
                  Before / After Split
                </label>
                <span className="font-mono text-[#98a2b3]">{Math.round(splitPct)}%</span>
              </div>
              <input
                id="split-slider"
                type="range"
                min={0}
                max={100}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                style={{ "--slider-accent": "#e11d48" } as React.CSSProperties}
                className="studio-slider mt-2 w-full"
              />
            </div>
          )}

          <div className="mt-auto space-y-2 border-t border-[#222633] pt-4">
            <label htmlFor="inpaint-format" className="block text-[11px] font-semibold uppercase tracking-wider text-[#98a2b3]">
              Export Format
            </label>
            <select
              id="inpaint-format"
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
              className="w-full rounded-md border border-[#2d3446] bg-[#191d28] px-2.5 py-2 text-xs text-white"
            >
              <option value="image/png">PNG (Lossless)</option>
              <option value="image/webp">WebP (92% Quality)</option>
              <option value="image/jpeg">JPG (92% Quality)</option>
            </select>
            <button
              id="inpaint-download-btn"
              type="button"
              disabled={!hasImage}
              onClick={handleDownload}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-[#3a4257] bg-[#202635] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2a3245] disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" />
              Download Image
            </button>
          </div>
        </aside>
      </div>

      {/* Bottom Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222633] bg-[#0f1117] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="inpaint-status">{statusMsg}</span>
        <span className="font-mono text-[#7c8699]">
          {hasImage ? `${imgSize.w}×${imgSize.h}px` : "No file"}
          {elapsedMs !== null ? ` · Last pass ${elapsedMs} ms` : ""}
        </span>
      </div>
    </section>
  );
}
