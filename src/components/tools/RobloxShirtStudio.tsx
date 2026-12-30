"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Brush,
  CheckCircle2,
  Download,
  Eraser,
  Image as ImageIcon,
  Layers,
  PaintBucket,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ROBLOX_HEIGHT,
  ROBLOX_UV_RECTS,
  ROBLOX_WIDTH,
  clipToUvIslands,
  findUvRectAt,
  validateRobloxBuffer,
  type RobloxGarment,
  type RobloxValidationReport,
} from "@/lib/roblox-uv";
import { Roblox3DPreview } from "./Roblox3DPreview";

type RobloxTool = "brush" | "fill" | "eraser";

const SWATCHES = [
  "#111827",
  "#e11d48",
  "#38bdf8",
  "#10b981",
  "#f59e0b",
  "#f8fafc",
  "#6366f1",
  "#ec4899",
];

function drawSampleHoodie(canvas: HTMLCanvasElement, garment: RobloxGarment) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);

  const primary = garment === "shirt" ? "#1e293b" : "#111827";
  const accent = garment === "shirt" ? "#e11d48" : "#38bdf8";
  const trim = "#f8fafc";

  for (const r of ROBLOX_UV_RECTS) {
    // Base garment fill inside UV island
    ctx.fillStyle = primary;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    if (garment === "shirt") {
      if (r.id === "torso_front") {
        // Hoodie pocket + chest stripe + drawstrings
        ctx.fillStyle = accent;
        ctx.fillRect(r.x, r.y + 42, r.w, 16);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(r.x + 22, r.y + 84, 84, 34);
        ctx.fillStyle = trim;
        ctx.fillRect(r.x + 48, r.y + 6, 4, 32);
        ctx.fillRect(r.x + 76, r.y + 6, 4, 32);
        ctx.fillRect(r.x + 46, r.y + 46, 36, 8);
      } else if (r.id === "torso_back") {
        ctx.fillStyle = accent;
        ctx.fillRect(r.x + 24, r.y + 26, 80, 12);
        ctx.fillRect(r.x + 44, r.y + 48, 40, 40);
      } else if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
        // Sleeve stripes + cuff
        ctx.fillStyle = accent;
        ctx.fillRect(r.x, r.y + 42, r.w, 12);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(r.x, r.y + r.h - 14, r.w, 14);
      } else if (r.id.endsWith("bottom") && r.group !== "torso") {
        // Leave hands bare transparent for skin tone
        ctx.clearRect(r.x, r.y, r.w, r.h);
      }
    } else {
      // Classic street cargo pants sample
      if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
        ctx.fillStyle = accent;
        ctx.fillRect(r.x + 8, r.y + 44, r.w - 16, 26);
        ctx.fillStyle = trim;
        ctx.fillRect(r.x, r.y + r.h - 18, r.w, 18);
      }
      if (r.id === "torso_front" || r.id === "torso_back") {
        ctx.fillStyle = accent;
        ctx.fillRect(r.x, r.y + 8, r.w, 12);
      }
    }
  }

  // Strictly guarantee zero dead-space leakage
  const img = ctx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
  const clipped = clipToUvIslands(img.data, ROBLOX_WIDTH, ROBLOX_HEIGHT);
  ctx.putImageData(new ImageData(new Uint8ClampedArray(clipped), ROBLOX_WIDTH, ROBLOX_HEIGHT), 0, 0);
}

export function RobloxShirtStudio() {
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const decalInputRef = useRef<HTMLInputElement | null>(null);
  const paintingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  const [garment, setGarment] = useState<RobloxGarment>("shirt");
  const [tool, setTool] = useState<RobloxTool>("brush");
  const [color, setColor] = useState("#e11d48");
  const [brushSize, setBrushSize] = useState(14);
  const [showGuides, setShowGuides] = useState(true);
  const [symmetry, setSymmetry] = useState(true);
  const [texVersion, setTexVersion] = useState(0);
  const [hoverLabel, setHoverLabel] = useState("Dead Space (Auto-Clipped Transparent)");
  const [report, setReport] = useState<RobloxValidationReport>({
    exactSizeOk: true,
    deadSpaceDirtyPixels: 0,
    coveredFaces: 0,
    totalFaces: ROBLOX_UV_RECTS.length,
    frontCovered: false,
    backCovered: false,
    semiTransparentPixels: 0,
    readyToUpload: false,
  });
  const [status, setStatus] = useState("Paint inside the 18 UV islands or load the sample streetwear hoodie.");

  const refreshComposite = useCallback(() => {
    const paint = paintCanvasRef.current;
    const disp = displayCanvasRef.current;
    if (!paint || !disp) return;

    const pCtx = paint.getContext("2d", { willReadFrequently: true })!;
    const raw = pCtx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    const rep = validateRobloxBuffer(raw.data, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    setReport(rep);

    const dCtx = disp.getContext("2d")!;
    dCtx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);

    // Subtle shaded dead-space background so creators immediately see valid islands
    if (showGuides) {
      dCtx.fillStyle = "rgba(18, 20, 27, 0.78)";
      dCtx.fillRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
      for (const r of ROBLOX_UV_RECTS) {
        dCtx.clearRect(r.x, r.y, r.w, r.h);
      }
    }

    dCtx.drawImage(paint, 0, 0);

    if (showGuides) {
      dCtx.lineWidth = 1;
      dCtx.font = "600 9px ui-monospace, monospace";
      dCtx.textBaseline = "top";
      for (const r of ROBLOX_UV_RECTS) {
        dCtx.strokeStyle = r.guideColor;
        dCtx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        dCtx.fillStyle = "rgba(12,13,16,0.72)";
        dCtx.fillRect(r.x + 2, r.y + 2, Math.min(r.w - 4, 62), 12);
        dCtx.fillStyle = "#f8fafc";
        const lbl = garment === "shirt" ? r.shirtLabel : r.pantsLabel;
        dCtx.fillText(lbl, r.x + 4, r.y + 4, r.w - 6);
      }
    }

    setTexVersion((v) => v + 1);
  }, [showGuides, garment]);

  // Initialize hidden paint buffer (exact 585x559)
  useEffect(() => {
    const paint = document.createElement("canvas");
    paint.width = ROBLOX_WIDTH;
    paint.height = ROBLOX_HEIGHT;
    paintCanvasRef.current = paint;
    drawSampleHoodie(paint, "shirt");
    refreshComposite();
  }, [refreshComposite]);

  const clipPaintBuffer = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const ctx = paint.getContext("2d", { willReadFrequently: true })!;
    const img = ctx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    const clipped = clipToUvIslands(img.data, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(clipped), ROBLOX_WIDTH, ROBLOX_HEIGHT),
      0,
      0
    );
  };

  const getUvCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * ROBLOX_WIDTH);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * ROBLOX_HEIGHT);
    return { x, y };
  };

  const strokeOnPaint = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const ctx = paint.getContext("2d")!;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brushSize;
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = color;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    // Optional mirror from right arm/leg onto left arm/leg horizontally
    if (symmetry) {
      const fromRect = findUvRectAt(from.x, from.y);
      if (fromRect && fromRect.group === "rightLimb") {
        const pairId = fromRect.id.replace("right_limb_", "left_limb_");
        const target = ROBLOX_UV_RECTS.find((r) => r.id === pairId);
        if (target) {
          const rx = from.x - fromRect.x;
          const ry = from.y - fromRect.y;
          const tx = to.x - fromRect.x;
          const ty = to.y - fromRect.y;
          ctx.beginPath();
          ctx.moveTo(target.x + (target.w - rx), target.y + ry);
          ctx.lineTo(target.x + (target.w - tx), target.y + ty);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    clipPaintBuffer();
    refreshComposite();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    const rect = findUvRectAt(pt.x, pt.y);

    if (tool === "fill") {
      const paint = paintCanvasRef.current;
      if (!paint || !rect) {
        setStatus("Click inside one of the 18 UV panels to fill it.");
        return;
      }
      const ctx = paint.getContext("2d")!;
      ctx.fillStyle = color;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      if (symmetry && rect.group === "rightLimb") {
        const pair = ROBLOX_UV_RECTS.find((r) => r.id === rect.id.replace("right_limb_", "left_limb_"));
        if (pair) ctx.fillRect(pair.x, pair.y, pair.w, pair.h);
      }
      clipPaintBuffer();
      refreshComposite();
      setStatus(`Filled ${garment === "shirt" ? rect.shirtLabel : rect.pantsLabel} (${rect.w}×${rect.h}).`);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    paintingRef.current = true;
    lastPtRef.current = pt;
    strokeOnPaint(pt, pt);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    const hit = findUvRectAt(pt.x, pt.y);
    setHoverLabel(
      hit
        ? `${garment === "shirt" ? hit.shirtLabel : hit.pantsLabel} (${hit.w}×${hit.h} at ${hit.x},${hit.y})`
        : "Dead Space (Locked Transparent)"
    );

    if (!paintingRef.current || !lastPtRef.current) return;
    strokeOnPaint(lastPtRef.current, pt);
    lastPtRef.current = pt;
  };

  const onPointerUp = () => {
    paintingRef.current = false;
    lastPtRef.current = null;
  };

  const handleLoadSample = () => {
    if (!paintCanvasRef.current) return;
    drawSampleHoodie(paintCanvasRef.current, garment);
    refreshComposite();
    setStatus(`Loaded sample 585×559 ${garment} template. Spin the 3D R6 avatar to check seams.`);
  };

  const handleBaseFillAll = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const ctx = paint.getContext("2d")!;
    for (const r of ROBLOX_UV_RECTS) {
      ctx.fillStyle = color;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    clipPaintBuffer();
    refreshComposite();
    setStatus("Filled all 18 valid UV islands while keeping dead space 100% transparent.");
  };

  const handleStampDecal = (file?: File) => {
    if (!file || !paintCanvasRef.current) return;
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const ctx = paintCanvasRef.current!.getContext("2d")!;
      // Stamp cleanly centered onto Torso Front (231, 74, 128x128)
      const scale = Math.min(108 / img.naturalWidth, 108 / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, 231 + (128 - dw) / 2, 74 + (128 - dh) / 2, dw, dh);
      clipPaintBuffer();
      refreshComposite();
      URL.revokeObjectURL(url);
      setStatus("Stamped decal onto Torso Front (128×128). Check 3D chest placement.");
    };
    img.src = url;
  };

  const handleClear = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    paint.getContext("2d")!.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    refreshComposite();
    setStatus("Cleared canvas to transparent 585×559 PNG.");
  };

  const handleDownload = () => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    clipPaintBuffer();
    paint.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roblox-classic-${garment}-585x559.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(`Downloaded exact ${ROBLOX_WIDTH}×${ROBLOX_HEIGHT} transparent PNG (${blob.size.toLocaleString()} B).`);
    }, "image/png");
  };

  return (
    <section
      aria-label="Roblox 585x559 UV Template Editor"
      className="rounded-xl border border-[#3a222b] bg-[#110f12] overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e1e25] bg-[#181317] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="roblox-sample-btn"
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#f43f5e] bg-[#f43f5e]/18 px-3 py-1.5 text-xs font-medium text-[#ffe4e6] hover:bg-[#f43f5e]/30"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Load Sample Image
          </button>
          <input
            ref={decalInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={(e) => handleStampDecal(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => decalInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#42323a] bg-[#221b20] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2d242a]"
          >
            <Upload className="h-3.5 w-3.5" />
            Add Chest Decal
          </button>
        </div>

        <div className="inline-flex rounded-md border border-[#3a2831] bg-[#110d10] p-0.5">
          <button
            id="roblox-garment-shirt"
            type="button"
            onClick={() => {
              setGarment("shirt");
              if (paintCanvasRef.current) drawSampleHoodie(paintCanvasRef.current, "shirt");
              refreshComposite();
            }}
            className={`rounded px-3 py-1 text-xs font-medium ${
              garment === "shirt" ? "bg-[#f43f5e] text-white" : "text-[#b89fa9] hover:text-white"
            }`}
          >
            Classic Shirt
          </button>
          <button
            id="roblox-garment-pants"
            type="button"
            onClick={() => {
              setGarment("pants");
              if (paintCanvasRef.current) drawSampleHoodie(paintCanvasRef.current, "pants");
              refreshComposite();
            }}
            className={`rounded px-3 py-1 text-xs font-medium ${
              garment === "pants" ? "bg-[#f43f5e] text-white" : "text-[#b89fa9] hover:text-white"
            }`}
          >
            Classic Pants
          </button>
        </div>
      </div>

      {/* Main Split: 2D Locked UV Canvas + Live 3D R6 Avatar Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_340px]">
        <div className="flex flex-col gap-3 p-4">
          {/* UV Painter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2d2027] bg-[#181318] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "brush", label: "Brush", icon: Brush },
                  { id: "fill", label: "Fill Panel", icon: PaintBucket },
                  { id: "eraser", label: "Erase", icon: Eraser },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  id={`roblox-tool-${id}`}
                  type="button"
                  onClick={() => setTool(id)}
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
                    tool === id
                      ? "border-[#f43f5e] bg-[#f43f5e]/20 text-white"
                      : "border-[#382931] bg-[#211a1f] text-[#c0aeb5]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleBaseFillAll}
                className="inline-flex items-center gap-1 rounded border border-[#382931] bg-[#211a1f] px-2.5 py-1 text-xs text-[#e2e8f0] hover:bg-[#2b2228]"
              >
                <Sparkles className="h-3 w-3 text-[#f43f5e]" />
                Fill All
              </button>
              <button
                type="button"
                onClick={handleClear}
                title="Clear to transparent PNG"
                className="rounded border border-[#382931] bg-[#211a1f] p-1.5 text-[#c0aeb5] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {SWATCHES.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-label={`Color ${s}`}
                  onClick={() => setColor(s)}
                  style={{ backgroundColor: s }}
                  className={`h-5 w-5 rounded-full border-2 ${
                    color === s ? "border-white scale-110" : "border-transparent"
                  }`}
                />
              ))}
              <input
                type="color"
                aria-label="Custom color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-6 w-7 cursor-pointer rounded border border-[#3a2a32] bg-transparent"
              />
            </div>
          </div>

          {/* 585x559 UV Canvas */}
          <div className="flex items-center justify-center rounded-lg border border-[#2d2027] checker-bg p-3 overflow-auto">
            <canvas
              ref={displayCanvasRef}
              id="roblox-uv-canvas"
              width={ROBLOX_WIDTH}
              height={ROBLOX_HEIGHT}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="w-full max-w-[585px] h-auto rounded border border-[#3d2d35] shadow-2xl cursor-crosshair touch-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b4a3ab]">
            <span className="font-mono">{hoverLabel}</span>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={(e) => setShowGuides(e.target.checked)}
                  className="accent-[#f43f5e]"
                />
                UV Labels
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={symmetry}
                  onChange={(e) => setSymmetry(e.target.checked)}
                  className="accent-[#f43f5e]"
                />
                Mirror Limbs
              </label>
              <div className="inline-flex items-center gap-1.5">
                <span>Brush</span>
                <input
                  type="range"
                  min={4}
                  max={48}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  style={{ "--slider-accent": "#f43f5e" } as React.CSSProperties}
                  className="studio-slider w-16"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: 3D R6 Avatar Preview + Upload Validation Checklist */}
        <aside className="flex flex-col gap-4 border-t border-[#2e1e25] bg-[#161115] p-4 xl:border-t-0 xl:border-l">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#f3e4ea]">
              <Layers className="h-3.5 w-3.5 text-[#f43f5e]" />
              3D R6 Avatar Preview
            </span>
            <span className="font-mono text-[10px] text-[#c0aeb5]">Drag to orbit</span>
          </div>

          <Roblox3DPreview
            textureCanvasRef={paintCanvasRef}
            version={texVersion}
            garment={garment}
          />

          <div className="rounded-lg border border-[#2d2027] bg-[#110d10] p-3 text-xs space-y-2">
            <p className="font-semibold text-white">Creator Hub Pre-Flight Check</p>
            <div className="flex items-center justify-between">
              <span className="text-[#b4a3ab]">Exact Dimensions</span>
              <span className="font-mono text-emerald-400">
                {report.exactSizeOk ? "585×559 OK" : "INVALID"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#b4a3ab]">Dead Space Pixels</span>
              <span className={`font-mono ${report.deadSpaceDirtyPixels === 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {report.deadSpaceDirtyPixels}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#b4a3ab]">Covered UV Faces</span>
              <span className="font-mono text-white">
                {report.coveredFaces} / {report.totalFaces}
              </span>
            </div>
            <div className="flex items-center gap-1.5 pt-1 text-[11px]">
              <CheckCircle2 className={`h-3.5 w-3.5 ${report.readyToUpload ? "text-emerald-400" : "text-amber-400"}`} />
              <span className={report.readyToUpload ? "text-emerald-300" : "text-amber-300"}>
                {report.readyToUpload
                  ? "Ready for Roblox Creator Hub"
                  : "Paint Torso Front & Back to finish"}
              </span>
            </div>
          </div>

          <button
            id="roblox-download-btn"
            type="button"
            onClick={handleDownload}
            className="mt-auto flex w-full items-center justify-center gap-2 rounded-md bg-[#f43f5e] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#fb7185]"
          >
            <Download className="h-3.5 w-3.5" />
            Download Transparent 585×559 PNG
          </button>
        </aside>
      </div>

      <div className="border-t border-[#2e1e25] bg-[#0d0a0c] px-4 py-2 text-[11px] text-[#b4a3ab]">
        <span id="roblox-status">{status}</span>
      </div>
    </section>
  );
}
