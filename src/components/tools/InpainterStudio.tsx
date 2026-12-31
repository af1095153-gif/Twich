"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Brush,
  Download,
  Eraser,
  Eye,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Move,
  Redo2,
  RotateCcw,
  Sparkles,
  SplitSquareHorizontal,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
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

  // Visible interactive DOM refs (mutated via rAF — ZERO React state on pointer move)
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const transformWrapRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cursorRingRef = useRef<HTMLDivElement | null>(null);

  // Mutable interaction refs
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const splitPctRef = useRef(50);
  const brushSizeRef = useRef(28);
  const toolRef = useRef<ToolMode>("brush");
  const compareModeRef = useRef(false);
  const holdOriginalRef = useRef(false);
  const hasResultRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const drawingRef = useRef(false);
  const maskDirtyRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const draggingSplitRef = useRef(false);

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
  const [maskHasStrokes, setMaskHasStrokes] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const [hasResult, setHasResult] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [holdingOriginal, setHoldingOriginal] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("image/png");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [statusMsg, setStatusMsg] = useState("Drop an image or load the sample beach photo to start.");

  // Keep lightweight refs synchronized with button/slider state
  useEffect(() => {
    brushSizeRef.current = brushSize;
  }, [brushSize]);
  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    compareModeRef.current = compareMode;
  }, [compareMode]);
  useEffect(() => {
    hasResultRef.current = hasResult;
  }, [hasResult]);
  useEffect(() => {
    zoomRef.current = zoom;
    if (transformWrapRef.current) {
      transformWrapRef.current.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${zoom})`;
    }
  }, [zoom]);

  const applyTransformDom = useCallback(() => {
    if (!transformWrapRef.current) return;
    transformWrapRef.current.style.transform = `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${zoomRef.current})`;
  }, []);

  const drawDisplayImmediate = useCallback(() => {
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
    if (holdOriginalRef.current) {
      ctx.drawImage(orig, 0, 0);
      return;
    }
    if (compareModeRef.current && hasResultRef.current) {
      const splitX = Math.round((disp.width * splitPctRef.current) / 100);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, splitX, disp.height);
      ctx.clip();
      ctx.drawImage(orig, 0, 0);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(splitX, 0, disp.width - splitX, disp.height);
      ctx.clip();
      ctx.drawImage(work, 0, 0);
      ctx.restore();

      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(splitX - 1, 0, 2, disp.height);
    } else {
      ctx.drawImage(work, 0, 0);
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.drawImage(mask, 0, 0);
      ctx.restore();
    }
  }, []);

  const scheduleDraw = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      drawDisplayImmediate();
    });
  }, [drawDisplayImmediate]);

  useEffect(() => {
    splitPctRef.current = splitPct;
    if (!hasImage) return;
    scheduleDraw();
  }, [hasImage, splitPct, compareMode, hasResult, holdingOriginal, scheduleDraw]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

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

      panRef.current = { x: 0, y: 0 };
      zoomRef.current = 1;
      splitPctRef.current = 50;
      compareModeRef.current = false;
      hasResultRef.current = false;
      maskDirtyRef.current = false;

      setImgSize({ w, h });
      setFileName(name.replace(/\.[^.]+$/, "") || "cleaned-photo");
      setHasImage(true);
      setHasResult(false);
      setCompareMode(false);
      setMaskHasStrokes(false);
      setElapsedMs(null);
      setZoom(1);
      setSplitPct(50);
      setStatusMsg("Paint over the object and its cast shadow, then click Run Inpaint.");

      requestAnimationFrame(() => {
        applyTransformDom();
        drawDisplayImmediate();
      });
    },
    [applyTransformDom, drawDisplayImmediate]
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

  const clearMask = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    mask.getContext("2d")!.clearRect(0, 0, mask.width, mask.height);
    maskDirtyRef.current = false;
    setMaskHasStrokes(false);
    scheduleDraw();
  }, [scheduleDraw]);

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = historyRef.current[historyIdxRef.current];
    workingCanvasRef.current?.getContext("2d")!.putImageData(snap, 0, 0);
    syncUndoFlags();
    const res = historyIdxRef.current > 0;
    hasResultRef.current = res;
    setHasResult(res);
    if (!res) {
      compareModeRef.current = false;
      setCompareMode(false);
    }
    scheduleDraw();
  }, [scheduleDraw]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = historyRef.current[historyIdxRef.current];
    workingCanvasRef.current?.getContext("2d")!.putImageData(snap, 0, 0);
    syncUndoFlags();
    hasResultRef.current = true;
    setHasResult(true);
    scheduleDraw();
  }, [scheduleDraw]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "[") {
        setBrushSize((s) => Math.max(6, s - 4));
      } else if (e.key === "]") {
        setBrushSize((s) => Math.min(120, s + 4));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo]);

  const updateCursorRing = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ring = cursorRingRef.current;
    const stage = stageRef.current;
    const disp = displayCanvasRef.current;
    if (!ring || !stage || !disp) return;

    if (toolRef.current === "pan" || (compareModeRef.current && hasResultRef.current)) {
      ring.style.opacity = "0";
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const dispRect = disp.getBoundingClientRect();
    const screenScale = dispRect.width / Math.max(1, disp.width);
    const dia = Math.max(6, brushSizeRef.current * screenScale);
    const x = e.clientX - stageRect.left - dia / 2;
    const y = e.clientY - stageRect.top - dia / 2;
    ring.style.width = `${dia}px`;
    ring.style.height = `${dia}px`;
    ring.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    ring.style.borderColor = toolRef.current === "eraser" ? "#94a3b8" : "#fb7185";
    ring.style.opacity = "1";
  };

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const disp = displayCanvasRef.current!;
    const rect = disp.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * disp.width,
      y: ((e.clientY - rect.top) / rect.height) * disp.height,
    };
  };

  const paintStroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext("2d")!;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brushSizeRef.current;
    if (toolRef.current === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "#e11d48";
      maskDirtyRef.current = true;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();
    scheduleDraw();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!hasImage || processing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateCursorRing(e);

    if (compareModeRef.current && hasResultRef.current) {
      draggingSplitRef.current = true;
      const rect = e.currentTarget.getBoundingClientRect();
      splitPctRef.current = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      scheduleDraw();
      return;
    }
    if (toolRef.current === "pan") {
      panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        px: panRef.current.x,
        py: panRef.current.y,
      };
      return;
    }
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    lastPtRef.current = pt;
    paintStroke(pt, pt);
  };

  // ZERO React setState calls inside onPointerMove — 60fps locked!
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    updateCursorRing(e);

    if (draggingSplitRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      splitPctRef.current = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
      scheduleDraw();
      return;
    }
    if (toolRef.current === "pan" && panStartRef.current) {
      panRef.current = {
        x: panStartRef.current.px + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.py + (e.clientY - panStartRef.current.y),
      };
      applyTransformDom();
      return;
    }
    if (!drawingRef.current || !lastPtRef.current) return;
    const pt = getCanvasPoint(e);
    paintStroke(lastPtRef.current, pt);
    lastPtRef.current = pt;
  };

  const onPointerUp = () => {
    if (draggingSplitRef.current) {
      setSplitPct(Math.round(splitPctRef.current));
    }
    if (drawingRef.current && maskDirtyRef.current) {
      setMaskHasStrokes(true);
    }
    drawingRef.current = false;
    lastPtRef.current = null;
    panStartRef.current = null;
    draggingSplitRef.current = false;
  };

  const onPointerLeave = () => {
    if (cursorRingRef.current) cursorRingRef.current.style.opacity = "0";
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
    compareModeRef.current = false;
    setCompareMode(false);
    setStatusMsg("Running Fast-Marching inpainting in background Web Worker…");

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

        historyRef.current = historyRef.current.slice(0, historyIdxRef.current + 1);
        historyRef.current.push(nextImg);
        if (historyRef.current.length > 20) historyRef.current.shift();
        historyIdxRef.current = historyRef.current.length - 1;
        syncUndoFlags();

        mCtx.clearRect(0, 0, w, h);
        maskDirtyRef.current = false;
        hasResultRef.current = true;
        compareModeRef.current = true;
        splitPctRef.current = 50;

        setMaskHasStrokes(false);
        setProcessing(false);
        setProgress(100);
        setElapsedMs(msg.elapsedMs);
        setHasResult(true);
        setCompareMode(true);
        setSplitPct(50);
        setStatusMsg(`Removed masked area locally in ${msg.elapsedMs} ms. Drag split slider or Hold to Compare.`);
        scheduleDraw();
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
  }, [processing, radius, dilatePx, scheduleDraw]);

  const cancelInpaint = useCallback(() => {
    reqIdRef.current += 1;
    workerRef.current?.terminate();
    workerRef.current = null;
    setProcessing(false);
    setProgress(0);
    setStatusMsg("Inpainting canceled. Adjust your mask or brush size and try again.");
  }, []);

  const handleReset = useCallback(() => {
    const orig = originalCanvasRef.current;
    const work = workingCanvasRef.current;
    const mask = maskCanvasRef.current;
    if (!orig || !work || !mask) return;
    if (processing) cancelInpaint();
    const wCtx = work.getContext("2d", { willReadFrequently: true })!;
    wCtx.clearRect(0, 0, work.width, work.height);
    wCtx.drawImage(orig, 0, 0);
    mask.getContext("2d")!.clearRect(0, 0, mask.width, mask.height);
    historyRef.current = [wCtx.getImageData(0, 0, work.width, work.height)];
    historyIdxRef.current = 0;
    syncUndoFlags();
    panRef.current = { x: 0, y: 0 };
    zoomRef.current = 1;
    maskDirtyRef.current = false;
    hasResultRef.current = false;
    compareModeRef.current = false;
    setHasResult(false);
    setCompareMode(false);
    setMaskHasStrokes(false);
    setElapsedMs(null);
    setZoom(1);
    setSplitPct(50);
    applyTransformDom();
    scheduleDraw();
    setStatusMsg("Reset to original image.");
  }, [processing, cancelInpaint, applyTransformDom, scheduleDraw]);

  const autoMaskSampleBuoy = useCallback(() => {
    const mask = maskCanvasRef.current;
    if (!mask) return;
    const ctx = mask.getContext("2d")!;
    ctx.clearRect(0, 0, mask.width, mask.height);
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
    maskDirtyRef.current = true;
    compareModeRef.current = false;
    setMaskHasStrokes(true);
    setCompareMode(false);
    scheduleDraw();
    setStatusMsg("Red buoy + shadow masked — click Erase / Inpaint to erase locally.");
  }, [scheduleDraw]);

  const handleDownload = () => {
    const work = workingCanvasRef.current;
    if (!work) return;
    const ext = exportFormat === "image/png" ? "png" : exportFormat === "image/webp" ? "webp" : "jpg";
    work.toBlob(
      (blob) => {
        if (!blob) {
          setStatusMsg("Could not export image blob.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${fileName}-inpainted.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      },
      exportFormat,
      exportFormat === "image/png" ? undefined : 0.92
    );
  };

  const startHoldOriginal = () => {
    if (!hasResult) return;
    holdOriginalRef.current = true;
    setHoldingOriginal(true);
    drawDisplayImmediate();
  };

  const endHoldOriginal = () => {
    if (!holdOriginalRef.current) return;
    holdOriginalRef.current = false;
    setHoldingOriginal(false);
    drawDisplayImmediate();
  };

  return (
    <section
      aria-label="Image Inpainting Workspace"
      className="rounded-xl border border-[#262a37] bg-[#111319] overflow-x-clip"
    >
      {/* Sticky Quick-Action Studio Toolbar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#222633] bg-[#151821] px-3 py-2 sm:px-4">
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
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#343a4c] bg-[#1c202c] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#252b3b]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload
          </button>
          <button
            id="inpaint-sample-btn"
            type="button"
            onClick={handleLoadSample}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#4c1d2a] bg-[#2a121a] px-3.5 text-xs font-medium text-[#fda4af] transition-colors hover:bg-[#3a1824]"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          {hasImage && fileName === "beach-buoy-sample" && (
            <button
              id="inpaint-automask-btn"
              type="button"
              onClick={autoMaskSampleBuoy}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#394156] bg-[#181c26] px-3 text-xs font-medium text-[#e2e8f0] hover:bg-[#222836]"
            >
              Auto-Mask Buoy
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="inpaint-undo-btn"
            type="button"
            disabled={!canUndo || processing}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#2a2f3e] bg-[#191d27] px-3 text-xs text-[#cbd5e1] disabled:opacity-35 hover:bg-[#222736]"
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>
          <button
            id="inpaint-redo-btn"
            type="button"
            disabled={!canRedo || processing}
            onClick={handleRedo}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            aria-label="Redo"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[#2a2f3e] bg-[#191d27] px-2.5 text-xs text-[#cbd5e1] disabled:opacity-35 hover:bg-[#222736]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            id="inpaint-reset-btn"
            type="button"
            disabled={!hasImage}
            onClick={handleReset}
            title="Reset image to original"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-md border border-[#2a2f3e] bg-[#191d27] px-3 text-xs text-[#cbd5e1] disabled:opacity-35 hover:bg-[#222736]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          {hasResult && (
            <>
              <button
                id="inpaint-hold-compare-btn"
                type="button"
                onPointerDown={startHoldOriginal}
                onPointerUp={endHoldOriginal}
                onPointerLeave={endHoldOriginal}
                onPointerCancel={endHoldOriginal}
                className={`inline-flex min-h-[44px] items-center gap-1 rounded-md border px-3 text-xs font-medium select-none touch-none ${
                  holdingOriginal
                    ? "border-amber-400 bg-amber-500/25 text-amber-100"
                    : "border-[#2f3546] bg-[#191d27] text-[#cbd5e1] hover:bg-[#222736]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {holdingOriginal ? "Original" : "Hold Before"}
              </button>
              <button
                id="inpaint-compare-btn"
                type="button"
                onClick={() => {
                  const next = !compareMode;
                  compareModeRef.current = next;
                  setCompareMode(next);
                  scheduleDraw();
                }}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors ${
                  compareMode
                    ? "border-[#e11d48] bg-[#e11d48]/20 text-[#ffe4e6]"
                    : "border-[#2f3546] bg-[#191d27] text-[#cbd5e1] hover:bg-[#222736]"
                }`}
              >
                <SplitSquareHorizontal className="h-3.5 w-3.5" />
                {compareMode ? "Split On" : "Compare"}
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!hasImage}
            onClick={handleDownload}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#3a4257] bg-[#202635] px-3 text-xs font-semibold text-white hover:bg-[#2a3245] disabled:opacity-35"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Download</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px]">
        <div
          ref={stageRef}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className="relative flex min-h-[380px] sm:min-h-[480px] items-center justify-center overflow-hidden checker-bg p-4 select-none touch-none"
        >
          {/* Floating GPU-accelerated live circular brush cursor */}
          <div
            ref={cursorRingRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 z-20 rounded-full border-2 border-[#fb7185] bg-[#e11d48]/10 opacity-0 will-change-transform"
            style={{ width: 28, height: 28, transition: "opacity 80ms linear" }}
          />

          {!hasImage ? (
            <div className="max-w-sm rounded-xl border border-dashed border-[#3b4254] bg-[#101218] p-7 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#3d202a] bg-[#231219] text-[#fb7185]">
                <Brush className="h-5 w-5" />
              </div>
              <p className="mt-4 text-sm font-medium text-white">
                Drop any photo here to erase objects locally
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#98a2b3]">
                PNG, JPG, or WebP. Processing runs inside a Web Worker in your tab with zero server
                uploads.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] rounded-md bg-[#e11d48] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#f43f5e]"
                >
                  Choose Image
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="min-h-[44px] rounded-md border border-[#373f53] bg-[#1a1f2b] px-4 text-xs font-medium text-[#e2e8f0] hover:bg-[#232a3a]"
                >
                  Load Sample Image
                </button>
              </div>
            </div>
          ) : (
            <div
              ref={transformWrapRef}
              className="relative inline-flex max-w-full items-center justify-center will-change-transform"
              style={{ transform: "translate3d(0px, 0px, 0) scale(1)", transformOrigin: "center center" }}
            >
              <canvas
                ref={displayCanvasRef}
                id="inpaint-canvas"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onPointerLeave={onPointerLeave}
                className={`max-h-[520px] max-w-full rounded border border-[#2f3546] shadow-md touch-none select-none ${
                  compareMode && hasResult
                    ? "cursor-ew-resize"
                    : tool === "pan"
                      ? "cursor-grab active:cursor-grabbing"
                      : "cursor-none"
                }`}
              />
              {compareMode && hasResult && !holdingOriginal && (
                <>
                  <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">
                    Before
                  </span>
                  <span className="pointer-events-none absolute top-2 right-2 rounded bg-[#e11d48]/90 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white">
                    After
                  </span>
                </>
              )}
              {holdingOriginal && (
                <span className="pointer-events-none absolute top-2 left-2 rounded bg-amber-500 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-black">
                  Original
                </span>
              )}
            </div>
          )}

          {processing && (
            <div className="absolute inset-x-4 bottom-4 z-30 rounded-lg border border-[#4c1d2a] bg-[#0e1015] p-3">
              <div className="flex items-center justify-between gap-3 text-xs text-[#ffe4e6]">
                <span className="flex items-center gap-2 min-w-0">
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#fb7185]" />
                  <span className="truncate">Reconstructing masked pixels locally…</span>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono">{progress}%</span>
                  <button
                    id="inpaint-cancel-btn"
                    type="button"
                    onClick={cancelInpaint}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[#5c2535] bg-[#2a121a] px-2.5 text-[11px] font-semibold text-[#fda4af] hover:bg-[#3a1824]"
                  >
                    <X className="h-3 w-3" />
                    Cancel
                  </button>
                </div>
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
                    compareModeRef.current = false;
                    setCompareMode(false);
                    setTool(id);
                  }}
                  className={`flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-md border py-2 text-[11px] font-medium transition-colors ${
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
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="flex min-h-[44px] items-center justify-center rounded border border-[#2a3040] bg-[#191d28] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    panRef.current = { x: 0, y: 0 };
                    setZoom(1);
                    applyTransformDom();
                  }}
                  className="min-h-[44px] rounded border border-[#2a3040] bg-[#191d28] font-mono text-[11px] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  100%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="flex min-h-[44px] items-center justify-center rounded border border-[#2a3040] bg-[#191d28] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    panRef.current = { x: 0, y: 0 };
                    setZoom(1);
                    applyTransformDom();
                  }}
                  aria-label="Fit canvas to viewport"
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded border border-[#2a3040] bg-[#191d28] text-[11px] text-[#cbd5e1] hover:bg-[#232939]"
                >
                  <Maximize2 className="h-3 w-3" />
                  Fit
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
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#e11d48] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#f43f5e] disabled:cursor-not-allowed disabled:bg-[#3a2029] disabled:text-[#8b7179]"
            >
              {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {processing ? `Reconstructing (${progress}%)` : "Erase / Inpaint"}
            </button>
            {processing && (
              <button
                type="button"
                onClick={cancelInpaint}
                className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-[#5c2535] bg-[#2a121a] px-3 text-xs font-medium text-[#fda4af] hover:bg-[#3a1824]"
              >
                <X className="h-3.5 w-3.5" />
                Cancel Processing
              </button>
            )}
            <button
              type="button"
              disabled={!maskHasStrokes || processing}
              onClick={clearMask}
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-md border border-[#2a3040] bg-[#191d28] px-3 text-xs text-[#cbd5e1] disabled:opacity-40 hover:bg-[#222838]"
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
              className="min-h-[44px] w-full rounded-md border border-[#2d3446] bg-[#191d28] px-2.5 text-xs text-white"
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
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-[#3a4257] bg-[#202635] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2a3245] disabled:opacity-35"
            >
              <Download className="h-3.5 w-3.5" />
              Download Image
            </button>
          </div>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-[#222633] bg-[#0f1117] px-4 py-2 text-[11px] text-[#98a2b3]">
        <span id="inpaint-status">{statusMsg}</span>
        <span className="font-mono text-[#7c8699]">
          {hasImage ? `${imgSize.w}×${imgSize.h}px` : "No file"}
          {elapsedMs !== null ? ` · Last pass ${elapsedMs} ms` : ""}
        </span>
      </div>
    </section>
  );
}
