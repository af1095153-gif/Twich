"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowDown,
  ArrowUp,
  Brush,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Lock,
  Maximize2,
  MousePointer2,
  PaintBucket,
  Redo2,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ROBLOX_HEIGHT,
  ROBLOX_UV_RECTS,
  ROBLOX_WIDTH,
  findUvRectAt,
  validateRobloxBuffer,
  type RobloxGarment,
  type RobloxValidationReport,
} from "@/lib/roblox-uv";
import {
  applyCollarCutout,
  applyPartFill,
  applySleeveCutout,
  buildShadingOverlayCanvas,
  renderOutfitPreset,
  type CollarPreset,
  type FillTarget,
  type OutfitPresetId,
  type PatternStyle,
  type SleevePreset,
} from "@/lib/roblox-presets";
import {
  PLACEMENT_PRESETS,
  fitInsidePanel,
  getCornerWorld,
  resizeFromCornerAnchored,
  snapAngleRad,
  type ResizeCorner,
  type TransformState,
} from "@/lib/roblox-transform";
import type { Roblox3DHandle } from "./Roblox3DPreview";

const LazyRoblox3DPreview = dynamic(
  () => import("./Roblox3DPreview").then((mod) => mod.Roblox3DPreview),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] w-full items-center justify-center rounded-lg border border-[#2c222a] bg-[#0e1017] text-xs text-[#b4a3ab]">
        Loading 3D R6 preview…
      </div>
    ),
  }
);

type ToolMode = "select" | "brush" | "fill" | "eraser";
type TabId = "design" | "layers" | "cutouts";
type MobilePane = "2d" | "3d";

interface BaseLayerItem {
  id: string;
  name: string;
  visible: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  baseW: number;
  baseH: number;
  opacity: number; // 0.1..1
  rotation: number; // radians
}

interface DecalLayer extends BaseLayerItem {
  kind: "decal";
  image: HTMLImageElement;
}

interface TextLayer extends BaseLayerItem {
  kind: "text";
  text: string;
  color: string;
  stroke: string;
  font: "sans" | "condensed" | "mono" | "serif";
}

type OverlayLayer = DecalLayer | TextLayer;

interface HistoryEntry {
  paintData: ImageData;
  layers: OverlayLayer[];
  selectedId: string | null;
}

type DragMode =
  | { type: "move"; layerId: string; offsetX: number; offsetY: number }
  | { type: "resize"; layerId: string; corner: ResizeCorner; start: TransformState }
  | { type: "rotate"; layerId: string; cx: number; cy: number };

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

const FONT_CSS: Record<TextLayer["font"], string> = {
  sans: "800 44px Inter, system-ui, sans-serif",
  condensed: "900 48px Impact, 'Arial Narrow', sans-serif",
  mono: "700 40px ui-monospace, SFMono-Regular, monospace",
  serif: "700 44px Georgia, serif",
};

const MAX_HISTORY = 25;
const CORNERS: ResizeCorner[] = ["nw", "ne", "se", "sw"];

function cloneLayers(layers: OverlayLayer[]): OverlayLayer[] {
  return layers.map((l) => ({ ...l }));
}

function applyUvMaskPath(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (const r of ROBLOX_UV_RECTS) {
    ctx.rect(r.x, r.y, r.w, r.h);
  }
  ctx.fill();
  ctx.restore();
}

export function RobloxShirtStudio() {
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shadingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const decalInputRef = useRef<HTMLInputElement | null>(null);
  const threeHandleRef = useRef<Roblox3DHandle | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  // Zero-setState mutable refs for 60fps painting/dragging/resizing/rotating
  const layersRef = useRef<OverlayLayer[]>([]);
  const selectedIdRef = useRef<string | null>(null);
  const toolRef = useRef<ToolMode>("select");
  const showGuidesRef = useRef(true);
  const showShadingRef = useRef(true);
  const garmentRef = useRef<RobloxGarment>("shirt");
  const colorRef = useRef("#e11d48");
  const brushSizeRef = useRef(14);
  const brushOpacityRef = useRef(1);
  const symmetryRef = useRef(true);
  const lockAspectRef = useRef(true);
  const snapRotateRef = useRef(false);
  const paintingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingValidationRef = useRef(false);
  const pendingImmediateTexRef = useRef(false);

  const historyRef = useRef<HistoryEntry[]>([]);
  const historyIdxRef = useRef(-1);

  const [garment, setGarment] = useState<RobloxGarment>("shirt");
  const [activeTab, setActiveTab] = useState<TabId>("design");
  const [mobilePane, setMobilePane] = useState<MobilePane>("2d");
  const [show3DDesktop, setShow3DDesktop] = useState(true);
  const [tool, setTool] = useState<ToolMode>("select");
  const [color, setColor] = useState("#e11d48");
  const [accentColor, setAccentColor] = useState("#0f172a");
  const [pattern, setPattern] = useState<PatternStyle>("solid");
  const [brushSize, setBrushSize] = useState(14);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [uvZoom, setUvZoom] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [showShading, setShowShading] = useState(true);
  const [symmetry, setSymmetry] = useState(true);
  const [lockAspect, setLockAspect] = useState(true);
  const [snapRotate, setSnapRotate] = useState(false);
  const [layersUi, setLayersUi] = useState<OverlayLayer[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newText, setNewText] = useState("ROBLOX");
  const [newTextFont, setNewTextFont] = useState<TextLayer["font"]>("condensed");
  const [newTextColor, setNewTextColor] = useState("#ffffff");
  const [newTextStroke, setNewTextStroke] = useState("#0f172a");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hoverLabel, setHoverLabel] = useState("Hover or tap any UV panel to inspect coordinates");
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
  const [status, setStatus] = useState(
    "Add a logo decal or sample decal, drag corners to resize smoothly, or paint directly inside UV islands."
  );

  useEffect(() => {
    toolRef.current = tool;
  }, [tool]);
  useEffect(() => {
    showGuidesRef.current = showGuides;
  }, [showGuides]);
  useEffect(() => {
    showShadingRef.current = showShading;
  }, [showShading]);
  useEffect(() => {
    garmentRef.current = garment;
  }, [garment]);
  useEffect(() => {
    colorRef.current = color;
  }, [color]);
  useEffect(() => {
    brushSizeRef.current = brushSize;
  }, [brushSize]);
  useEffect(() => {
    brushOpacityRef.current = brushOpacity / 100;
  }, [brushOpacity]);
  useEffect(() => {
    symmetryRef.current = symmetry;
  }, [symmetry]);
  useEffect(() => {
    lockAspectRef.current = lockAspect;
  }, [lockAspect]);
  useEffect(() => {
    snapRotateRef.current = snapRotate;
  }, [snapRotate]);

  const updateUndoFlags = () => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const pushHistory = useCallback(() => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const paintData = paint
      .getContext("2d", { willReadFrequently: true })!
      .getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    const entry: HistoryEntry = {
      paintData,
      layers: cloneLayers(layersRef.current),
      selectedId: selectedIdRef.current,
    };
    historyRef.current = historyRef.current.slice(0, historyIdxRef.current + 1);
    historyRef.current.push(entry);
    if (historyRef.current.length > MAX_HISTORY) historyRef.current.shift();
    historyIdxRef.current = historyRef.current.length - 1;
    updateUndoFlags();
  }, []);

  const renderFrameImmediate = useCallback((runValidation = false, immediateTex = false) => {
    const paint = paintCanvasRef.current;
    const comp = compositeCanvasRef.current;
    const disp = displayCanvasRef.current;
    if (!paint || !comp || !disp) return;

    const cCtx = comp.getContext("2d", { willReadFrequently: true })!;
    cCtx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    cCtx.drawImage(paint, 0, 0);

    // Draw visible overlay decal & text layers with per-layer opacity
    for (const layer of layersRef.current) {
      if (!layer.visible) continue;
      cCtx.save();
      cCtx.globalAlpha = Math.max(0.05, Math.min(1, layer.opacity));
      cCtx.translate(layer.x, layer.y);
      cCtx.rotate(layer.rotation);
      if (layer.kind === "decal") {
        cCtx.drawImage(layer.image, -layer.w / 2, -layer.h / 2, layer.w, layer.h);
      } else {
        cCtx.font = FONT_CSS[layer.font];
        cCtx.textAlign = "center";
        cCtx.textBaseline = "middle";
        const textW = Math.max(1, cCtx.measureText(layer.text).width);
        const sx = layer.w / textW;
        const sy = layer.h / 44;
        cCtx.scale(sx, sy);
        cCtx.lineJoin = "round";
        cCtx.lineWidth = 5;
        cCtx.strokeStyle = layer.stroke;
        cCtx.strokeText(layer.text, 0, 0);
        cCtx.fillStyle = layer.color;
        cCtx.fillText(layer.text, 0, 0);
      }
      cCtx.restore();
    }

    if (showShadingRef.current && shadingCanvasRef.current) {
      cCtx.save();
      cCtx.globalCompositeOperation = "source-atop";
      cCtx.drawImage(shadingCanvasRef.current, 0, 0);
      cCtx.restore();
    }

    // Single-path union mask guarantees alpha=0 outside 18 official Roblox UV rectangles
    applyUvMaskPath(cCtx);

    // Throttled texture upload (~12fps while dragging, instant on release/button)
    threeHandleRef.current?.markTextureDirty(immediateTex);

    // Render editor display canvas (guides & transform gizmo never baked into composite/PNG!)
    const dCtx = disp.getContext("2d")!;
    dCtx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);

    if (showGuidesRef.current) {
      dCtx.fillStyle = "rgba(18, 20, 27, 0.78)";
      dCtx.fillRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
      for (const r of ROBLOX_UV_RECTS) {
        dCtx.clearRect(r.x, r.y, r.w, r.h);
      }
    }

    dCtx.drawImage(comp, 0, 0);

    if (showGuidesRef.current) {
      dCtx.lineWidth = 1;
      dCtx.font = "600 9px ui-monospace, monospace";
      dCtx.textBaseline = "top";
      for (const r of ROBLOX_UV_RECTS) {
        dCtx.strokeStyle = r.guideColor;
        dCtx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        dCtx.fillStyle = "rgba(12,13,16,0.72)";
        dCtx.fillRect(r.x + 2, r.y + 2, Math.min(r.w - 4, 62), 12);
        dCtx.fillStyle = "#f8fafc";
        const lbl = garmentRef.current === "shirt" ? r.shirtLabel : r.pantsLabel;
        dCtx.fillText(lbl, r.x + 4, r.y + 4, r.w - 6);
      }
    }

    // Crisp selection box, 4 corner square handles (~12px visible), and top rotation handle
    const sel = layersRef.current.find((l) => l.id === selectedIdRef.current && l.visible);
    if (sel) {
      const rect = disp.getBoundingClientRect();
      const cssScale = rect.width > 0 ? rect.width / ROBLOX_WIDTH : 1;
      const handleHalf = Math.max(5, Math.min(9, 6 / cssScale));
      const rotStem = Math.max(20, Math.min(34, 24 / cssScale));
      const rotRadius = Math.max(6, Math.min(10, 7 / cssScale));

      dCtx.save();
      dCtx.translate(sel.x, sel.y);
      dCtx.rotate(sel.rotation);

      dCtx.strokeStyle = "#f43f5e";
      dCtx.lineWidth = Math.max(1.4, 1.8 / cssScale);
      dCtx.setLineDash([5, 3]);
      dCtx.strokeRect(-sel.w / 2, -sel.h / 2, sel.w, sel.h);
      dCtx.setLineDash([]);

      // Top rotation stem + knob
      dCtx.beginPath();
      dCtx.moveTo(0, -sel.h / 2);
      dCtx.lineTo(0, -sel.h / 2 - rotStem);
      dCtx.stroke();

      dCtx.fillStyle = "#38bdf8";
      dCtx.strokeStyle = "#090b10";
      dCtx.lineWidth = Math.max(1.3, 1.5 / cssScale);
      dCtx.beginPath();
      dCtx.arc(0, -sel.h / 2 - rotStem, rotRadius, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.stroke();

      // 4 crisp corner square resize handles
      const pts: [number, number][] = [
        [-sel.w / 2, -sel.h / 2],
        [sel.w / 2, -sel.h / 2],
        [sel.w / 2, sel.h / 2],
        [-sel.w / 2, sel.h / 2],
      ];
      dCtx.fillStyle = "#f8fafc";
      dCtx.strokeStyle = "#e11d48";
      dCtx.lineWidth = Math.max(1.4, 1.8 / cssScale);
      for (const [cx, cy] of pts) {
        dCtx.fillRect(cx - handleHalf, cy - handleHalf, handleHalf * 2, handleHalf * 2);
        dCtx.strokeRect(cx - handleHalf, cy - handleHalf, handleHalf * 2, handleHalf * 2);
      }
      dCtx.restore();
    }

    if (runValidation) {
      const raw = cCtx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
      setReport(validateRobloxBuffer(raw.data, ROBLOX_WIDTH, ROBLOX_HEIGHT));
    }
  }, []);

  const scheduleFrame = useCallback(
    (runValidation = false, immediateTex = false) => {
      if (runValidation) pendingValidationRef.current = true;
      if (immediateTex) pendingImmediateTexRef.current = true;
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const val = pendingValidationRef.current;
        const imm = pendingImmediateTexRef.current;
        pendingValidationRef.current = false;
        pendingImmediateTexRef.current = false;
        renderFrameImmediate(val, imm);
      });
    },
    [renderFrameImmediate]
  );

  // Initialize canonical canvases on next animation frame so initial mount never blocks hydration
  useEffect(() => {
    const paint = document.createElement("canvas");
    paint.width = ROBLOX_WIDTH;
    paint.height = ROBLOX_HEIGHT;
    const comp = document.createElement("canvas");
    comp.width = ROBLOX_WIDTH;
    comp.height = ROBLOX_HEIGHT;

    paintCanvasRef.current = paint;
    compositeCanvasRef.current = comp;
    shadingCanvasRef.current = buildShadingOverlayCanvas();

    renderOutfitPreset(paint, "hoodie", "shirt");
    const initFrame = requestAnimationFrame(() => {
      pushHistory();
      renderFrameImmediate(true, true);
    });

    const urls = objectUrlsRef.current;
    return () => {
      cancelAnimationFrame(initFrame);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      for (const u of urls) URL.revokeObjectURL(u);
    };
  }, [pushHistory, renderFrameImmediate]);

  useEffect(() => {
    if (!paintCanvasRef.current) return;
    scheduleFrame(false, true);
  }, [showGuides, showShading, garment, uvZoom, scheduleFrame]);

  const applyHistoryEntry = useCallback(
    (entry: HistoryEntry) => {
      const paint = paintCanvasRef.current;
      if (!paint) return;
      paint.getContext("2d")!.putImageData(entry.paintData, 0, 0);
      const nextLayers = cloneLayers(entry.layers);
      layersRef.current = nextLayers;
      selectedIdRef.current = entry.selectedId;
      setLayersUi(nextLayers);
      setSelectedId(entry.selectedId);
      updateUndoFlags();
      renderFrameImmediate(true, true);
    },
    [renderFrameImmediate]
  );

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    applyHistoryEntry(historyRef.current[historyIdxRef.current]);
    setStatus("Undid last change.");
  }, [applyHistoryEntry]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    applyHistoryEntry(historyRef.current[historyIdxRef.current]);
    setStatus("Redid change.");
  }, [applyHistoryEntry]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleUndo, handleRedo]);

  const getUvCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cssScale = rect.width > 0 ? rect.width / ROBLOX_WIDTH : 1;
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * ROBLOX_WIDTH,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * ROBLOX_HEIGHT,
      cssScale,
    };
  };

  // Hit-test rotated handles with >= 32px screen-equivalent invisible touch radius!
  const hitTestLayers = (pt: { x: number; y: number; cssScale: number }): DragMode | null => {
    const hitRadiusUv = Math.max(16, 18 / Math.max(0.25, pt.cssScale));
    const rotStemUv = Math.max(20, Math.min(34, 24 / Math.max(0.25, pt.cssScale)));

    const sel = layersRef.current.find((l) => l.id === selectedIdRef.current && l.visible);
    if (sel) {
      const dx = pt.x - sel.x;
      const dy = pt.y - sel.y;
      const cos = Math.cos(-sel.rotation);
      const sin = Math.sin(-sel.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      // Top rotation handle
      if (Math.hypot(lx, ly - (-sel.h / 2 - rotStemUv)) <= hitRadiusUv) {
        return { type: "rotate", layerId: sel.id, cx: sel.x, cy: sel.y };
      }

      // 4 corners in world space (exact hit test even at large rotations)
      for (const corner of CORNERS) {
        const cw = getCornerWorld(sel, corner);
        if (Math.hypot(pt.x - cw.x, pt.y - cw.y) <= hitRadiusUv) {
          return {
            type: "resize",
            layerId: sel.id,
            corner,
            start: { x: sel.x, y: sel.y, w: sel.w, h: sel.h, rotation: sel.rotation },
          };
        }
      }
    }

    // Top-down layer body hit test
    for (let i = layersRef.current.length - 1; i >= 0; i--) {
      const l = layersRef.current[i];
      if (!l.visible) continue;
      const dx = pt.x - l.x;
      const dy = pt.y - l.y;
      const cos = Math.cos(-l.rotation);
      const sin = Math.sin(-l.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= l.w / 2 + 8 && Math.abs(ly) <= l.h / 2 + 8) {
        return { type: "move", layerId: l.id, offsetX: pt.x - l.x, offsetY: pt.y - l.y };
      }
    }
    return null;
  };

  const strokeOnPaint = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const ctx = paint.getContext("2d")!;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brushSizeRef.current;
    ctx.globalAlpha = toolRef.current === "eraser" ? 1 : brushOpacityRef.current;
    if (toolRef.current === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = colorRef.current;
    }
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();

    if (symmetryRef.current) {
      const fromRect = findUvRectAt(Math.floor(from.x), Math.floor(from.y));
      if (fromRect && fromRect.group === "rightLimb") {
        const target = ROBLOX_UV_RECTS.find(
          (r) => r.id === fromRect.id.replace("right_limb_", "left_limb_")
        );
        if (target) {
          ctx.beginPath();
          ctx.moveTo(target.x + (target.w - (from.x - fromRect.x)), target.y + (from.y - fromRect.y));
          ctx.lineTo(target.x + (target.w - (to.x - fromRect.x)), target.y + (to.y - fromRect.y));
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    scheduleFrame(false, false);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (toolRef.current === "select") {
      const hit = hitTestLayers(pt);
      if (hit) {
        dragRef.current = hit;
        selectedIdRef.current = hit.layerId;
        setSelectedId(hit.layerId);
        scheduleFrame(false, false);
      } else {
        selectedIdRef.current = null;
        setSelectedId(null);
        scheduleFrame(false, false);
      }
      return;
    }

    if (toolRef.current === "fill") {
      const rect = findUvRectAt(Math.floor(pt.x), Math.floor(pt.y));
      if (!rect || !paintCanvasRef.current) {
        setStatus("Tap inside one of the 18 UV panels to fill it.");
        return;
      }
      const ctx = paintCanvasRef.current.getContext("2d")!;
      ctx.fillStyle = colorRef.current;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      if (symmetryRef.current && rect.group === "rightLimb") {
        const pair = ROBLOX_UV_RECTS.find((r) => r.id === rect.id.replace("right_limb_", "left_limb_"));
        if (pair) ctx.fillRect(pair.x, pair.y, pair.w, pair.h);
      }
      pushHistory();
      renderFrameImmediate(true, true);
      setStatus(`Filled ${garment === "shirt" ? rect.shirtLabel : rect.pantsLabel}.`);
      return;
    }

    paintingRef.current = true;
    lastPtRef.current = pt;
    strokeOnPaint(pt, pt);
  };

  // ZERO React setState calls inside onPointerMove — 60fps locked!
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    const drag = dragRef.current;

    if (drag) {
      const layer = layersRef.current.find((l) => l.id === drag.layerId);
      if (!layer) return;
      if (drag.type === "move") {
        layer.x = pt.x - drag.offsetX;
        layer.y = pt.y - drag.offsetY;
      } else if (drag.type === "resize") {
        const next = resizeFromCornerAnchored({
          start: drag.start,
          corner: drag.corner,
          pointerX: pt.x,
          pointerY: pt.y,
          lockAspect: lockAspectRef.current,
        });
        layer.x = next.x;
        layer.y = next.y;
        layer.w = next.w;
        layer.h = next.h;
      } else if (drag.type === "rotate") {
        const raw = Math.atan2(pt.y - drag.cy, pt.x - drag.cx) + Math.PI / 2;
        layer.rotation = snapRotateRef.current || e.shiftKey ? snapAngleRad(raw, 15) : raw;
      }
      scheduleFrame(false, false);
      return;
    }

    if (paintingRef.current && lastPtRef.current) {
      strokeOnPaint(lastPtRef.current, pt);
      lastPtRef.current = pt;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    const hitRect = findUvRectAt(Math.floor(pt.x), Math.floor(pt.y));
    setHoverLabel(
      hitRect
        ? `${garment === "shirt" ? hitRect.shirtLabel : hitRect.pantsLabel} (${hitRect.w}×${hitRect.h} @ ${hitRect.x},${hitRect.y})`
        : "Dead Space (Locked Transparent)"
    );

    if (paintingRef.current) {
      paintingRef.current = false;
      lastPtRef.current = null;
      pushHistory();
      renderFrameImmediate(true, true);
    }
    if (dragRef.current) {
      dragRef.current = null;
      setLayersUi(cloneLayers(layersRef.current));
      pushHistory();
      renderFrameImmediate(true, true);
    }
  };

  const syncLayers = (next: OverlayLayer[], selectId?: string | null, recordHistory = true) => {
    const cloned = cloneLayers(next);
    layersRef.current = cloned;
    setLayersUi(cloned);
    if (selectId !== undefined) {
      selectedIdRef.current = selectId;
      setSelectedId(selectId);
    }
    if (recordHistory) pushHistory();
    renderFrameImmediate(true, true);
  };

  const updateSelectedLayer = (
    updater: (layer: OverlayLayer) => OverlayLayer,
    commitHistory = false
  ) => {
    if (!selectedIdRef.current) return;
    const next = layersRef.current.map((l) => (l.id === selectedIdRef.current ? updater(l) : l));
    layersRef.current = next;
    setLayersUi(cloneLayers(next));
    if (commitHistory) {
      pushHistory();
      renderFrameImmediate(true, true);
    } else {
      scheduleFrame(false, false);
    }
  };

  const addDecalFromUrl = (url: string, label: string) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const baseW = aspect >= 1 ? 92 : Math.round(92 * aspect);
      const baseH = aspect >= 1 ? Math.round(92 / aspect) : 92;
      const layer: DecalLayer = {
        id: `decal-${Date.now()}-${Math.round(Math.random() * 999)}`,
        kind: "decal",
        name: label,
        image: img,
        visible: true,
        x: 295,
        y: 138,
        w: baseW,
        h: baseH,
        baseW,
        baseH,
        opacity: 1,
        rotation: 0,
      };
      toolRef.current = "select";
      setTool("select");
      syncLayers([...layersRef.current, layer], layer.id, true);
      setMobilePane("2d");
      setStatus(
        "Decal added on Front Torso — drag any corner to resize (opposite corner stays anchored), or use the Selected Layer controls below."
      );
    };
    img.onerror = () => setStatus("Could not load that decal image.");
    img.src = url;
  };

  const handleUploadDecal = (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    objectUrlsRef.current.push(url);
    addDecalFromUrl(url, file.name.slice(0, 20));
  };

  const handleAddText = () => {
    const clean = newText.trim() || "GG";
    const layer: TextLayer = {
      id: `text-${Date.now()}-${Math.round(Math.random() * 999)}`,
      kind: "text",
      name: `"${clean.slice(0, 12)}"`,
      text: clean,
      color: newTextColor,
      stroke: newTextStroke,
      font: newTextFont,
      visible: true,
      x: 295,
      y: 138,
      w: 106,
      h: 38,
      baseW: 106,
      baseH: 38,
      opacity: 1,
      rotation: 0,
    };
    toolRef.current = "select";
    setTool("select");
    syncLayers([...layersRef.current, layer], layer.id, true);
    setMobilePane("2d");
    setStatus("Text layer added on Front Torso — drag corners, rotate, or pick a 1-tap preset below.");
  };

  const applyPreset = (presetId: OutfitPresetId) => {
    if (!paintCanvasRef.current) return;
    renderOutfitPreset(paintCanvasRef.current, presetId, garment);
    pushHistory();
    renderFrameImmediate(true, true);
    setStatus(`Applied ${presetId} starter preset (${garment}).`);
  };

  const runPartFill = (target: FillTarget) => {
    if (!paintCanvasRef.current) return;
    applyPartFill(paintCanvasRef.current, target, color, accentColor, pattern);
    pushHistory();
    renderFrameImmediate(true, true);
    setStatus(`Filled ${target} with ${pattern} pattern.`);
  };

  const runSleeve = (preset: SleevePreset) => {
    if (!paintCanvasRef.current) return;
    applySleeveCutout(paintCanvasRef.current, preset);
    pushHistory();
    renderFrameImmediate(true, true);
    setStatus(`Applied ${preset} sleeve cutout (transparent skin shows beneath).`);
  };

  const runCollar = (collar: CollarPreset) => {
    if (!paintCanvasRef.current) return;
    applyCollarCutout(paintCanvasRef.current, collar);
    pushHistory();
    renderFrameImmediate(true, true);
    setStatus(`Cut ${collar} neckline transparent on torso.`);
  };

  const moveLayer = (id: string, delta: number) => {
    const arr = [...layersRef.current];
    const idx = arr.findIndex((l) => l.id === id);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= arr.length) return;
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    syncLayers(arr, undefined, true);
  };

  const duplicateSelected = () => {
    const sel = layersRef.current.find((l) => l.id === selectedIdRef.current);
    if (!sel) return;
    const copy: OverlayLayer = {
      ...sel,
      id: `${sel.kind}-${Date.now()}-${Math.round(Math.random() * 999)}`,
      name: `${sel.name} copy`,
      x: Math.min(ROBLOX_WIDTH - 30, sel.x + 16),
      y: Math.min(ROBLOX_HEIGHT - 30, sel.y + 16),
    };
    syncLayers([...layersRef.current, copy], copy.id, true);
    setStatus(`Duplicated "${sel.name}".`);
  };

  const deleteSelected = () => {
    if (!selectedIdRef.current) return;
    const id = selectedIdRef.current;
    syncLayers(
      layersRef.current.filter((l) => l.id !== id),
      null,
      true
    );
    setStatus("Deleted selected layer.");
  };

  const handleResetAll = () => {
    if (!paintCanvasRef.current) return;
    renderOutfitPreset(paintCanvasRef.current, "hoodie", garment);
    syncLayers([], null, true);
    setUvZoom(1);
    setStatus("Reset studio to default hoodie template.");
  };

  const handleDownload = () => {
    const comp = compositeCanvasRef.current;
    if (!comp) return;
    // Render crisp exact 585×559 RGBA PNG completely independent of DPR/CSS zoom & guides
    const out = document.createElement("canvas");
    out.width = ROBLOX_WIDTH;
    out.height = ROBLOX_HEIGHT;
    const oCtx = out.getContext("2d")!;
    oCtx.drawImage(comp, 0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    applyUvMaskPath(oCtx);

    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roblox-classic-${garment}-585x559.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(
        `Downloaded exact ${ROBLOX_WIDTH}×${ROBLOX_HEIGHT} transparent PNG (${blob.size.toLocaleString()} bytes) — ready for Creator Hub.`
      );
    }, "image/png");
  };

  const selectedLayer = layersUi.find((l) => l.id === selectedId) ?? null;
  const selectedScalePct = selectedLayer
    ? Math.max(10, Math.min(300, Math.round((selectedLayer.w / Math.max(1, selectedLayer.baseW)) * 100)))
    : 100;
  const selectedDeg = selectedLayer
    ? Math.round((((selectedLayer.rotation * 180) / Math.PI) % 360 + 540) % 360 - 180)
    : 0;

  const setSelectedScale = (pct: number, commit = false) => {
    const clamped = Math.max(10, Math.min(300, pct));
    const factor = clamped / 100;
    updateSelectedLayer(
      (l) => ({
        ...l,
        w: Math.max(12, Math.round(l.baseW * factor)),
        h: Math.max(12, Math.round(l.baseH * factor)),
      }),
      commit
    );
  };

  return (
    <section
      aria-label="Roblox 585x559 UV Template Studio"
      className="rounded-xl border border-[#3a222b] bg-[#110f12] overflow-x-clip"
    >
      {/* Sticky Quick-Action Top Bar */}
      <div className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 rounded-t-xl border-b border-[#2e1e25] bg-[#181317] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="roblox-sample-btn"
            type="button"
            onClick={() => applyPreset("hoodie")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#f43f5e] bg-[#f43f5e]/18 px-3 text-xs font-medium text-[#ffe4e6] hover:bg-[#f43f5e]/30"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Load Sample</span>
            <span className="sm:hidden">Sample</span>
          </button>
          <input
            ref={decalInputRef}
            type="file"
            accept="image/png,image/webp,image/jpeg"
            className="hidden"
            onChange={(e) => {
              handleUploadDecal(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            id="roblox-upload-decal-btn"
            type="button"
            onClick={() => decalInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#42323a] bg-[#221b20] px-3 text-xs font-medium text-white hover:bg-[#2d242a]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Logo
          </button>
          <button
            id="roblox-sample-decal-btn"
            type="button"
            onClick={() => addDecalFromUrl("/samples/emote-frog.png", "Frog Badge")}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#3b2c33] bg-[#1b1519] px-3 text-xs text-[#e2d4da] hover:bg-[#261d22]"
          >
            + Sample Decal
          </button>
          <button
            id="roblox-undo-btn"
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#382931] bg-[#211a1f] text-[#cbd5e1] disabled:opacity-35 hover:bg-[#2c2228]"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            id="roblox-redo-btn"
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#382931] bg-[#211a1f] text-[#cbd5e1] disabled:opacity-35 hover:bg-[#2c2228]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            id="roblox-reset-btn"
            type="button"
            onClick={handleResetAll}
            title="Reset template"
            className="inline-flex min-h-[44px] items-center gap-1 rounded border border-[#382931] bg-[#211a1f] px-3 text-xs text-[#cbd5e1] hover:bg-[#2c2228]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[#3a2831] bg-[#110d10] p-0.5">
            <button
              id="roblox-garment-shirt"
              type="button"
              onClick={() => {
                garmentRef.current = "shirt";
                setGarment("shirt");
                if (paintCanvasRef.current) renderOutfitPreset(paintCanvasRef.current, "hoodie", "shirt");
                pushHistory();
                renderFrameImmediate(true, true);
              }}
              className={`min-h-[40px] rounded px-3 text-xs font-medium ${
                garment === "shirt" ? "bg-[#f43f5e] text-white" : "text-[#b89fa9] hover:text-white"
              }`}
            >
              Shirt
            </button>
            <button
              id="roblox-garment-pants"
              type="button"
              onClick={() => {
                garmentRef.current = "pants";
                setGarment("pants");
                if (paintCanvasRef.current) renderOutfitPreset(paintCanvasRef.current, "hoodie", "pants");
                pushHistory();
                renderFrameImmediate(true, true);
              }}
              className={`min-h-[40px] rounded px-3 text-xs font-medium ${
                garment === "pants" ? "bg-[#f43f5e] text-white" : "text-[#b89fa9] hover:text-white"
              }`}
            >
              Pants
            </button>
          </div>

          <button
            id="roblox-desktop-3d-toggle"
            type="button"
            onClick={() => setShow3DDesktop((v) => !v)}
            className="hidden xl:inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#3a2831] bg-[#211a1f] px-3 text-xs font-medium text-[#e2d4da] hover:bg-[#2c2228]"
          >
            {show3DDesktop ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {show3DDesktop ? "Hide 3D" : "Show 3D"}
          </button>

          <button
            id="roblox-topbar-download-btn"
            type="button"
            onClick={handleDownload}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[#f43f5e] px-3.5 text-xs font-semibold text-white hover:bg-[#fb7185]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Mobile 2D Editor / 3D Preview Tab Toggle */}
      <div className="grid grid-cols-2 border-b border-[#2e1e25] bg-[#140f13] p-1.5 gap-1.5 xl:hidden">
        <button
          id="roblox-mobile-tab-2d"
          type="button"
          onClick={() => setMobilePane("2d")}
          className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
            mobilePane === "2d" ? "bg-[#f43f5e] text-white" : "bg-[#1e171c] text-[#c0aeb5]"
          }`}
        >
          2D Editor (585×559)
        </button>
        <button
          id="roblox-mobile-tab-3d"
          type="button"
          onClick={() => setMobilePane("3d")}
          className={`min-h-[44px] rounded-md text-xs font-semibold transition-colors ${
            mobilePane === "3d" ? "bg-[#f43f5e] text-white" : "bg-[#1e171c] text-[#c0aeb5]"
          }`}
        >
          3D Preview (R6)
        </button>
      </div>

      {/* Main Responsive Studio Grid */}
      <div
        className={`grid grid-cols-1 ${
          show3DDesktop ? "xl:grid-cols-[260px_1fr_320px]" : "xl:grid-cols-[260px_1fr]"
        }`}
      >
        {/* Left Design / Layers / Cutouts Panel */}
        <aside className="flex flex-col border-b border-[#2e1e25] bg-[#151014] xl:border-b-0 xl:border-r">
          <div className="grid grid-cols-3 border-b border-[#2e1e25] text-[11px] font-semibold">
            {(
              [
                { id: "design", label: "Design" },
                { id: "layers", label: `Layers (${layersUi.length})` },
                { id: "cutouts", label: "Cutouts" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                id={`roblox-tab-${t.id}`}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[44px] transition-colors ${
                  activeTab === t.id
                    ? "border-b-2 border-[#f43f5e] bg-[#1d151b] text-white"
                    : "text-[#a9949d] hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-3.5 space-y-4 max-h-[540px] overflow-y-auto">
            {activeTab === "design" && (
              <>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Starter Outfits
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {(["hoodie", "varsity", "jersey", "camo", "flannel", "blank"] as OutfitPresetId[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => applyPreset(p)}
                        className="min-h-[40px] rounded border border-[#3a2831] bg-[#20181e] text-[11px] font-medium capitalize text-[#e2d4da] hover:border-[#f43f5e] hover:text-white"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#2b1d24] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Part Fill &amp; Patterns
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SWATCHES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-label={`Color ${s}`}
                        onClick={() => setColor(s)}
                        style={{ backgroundColor: s }}
                        className={`h-7 w-7 rounded-full border-2 ${
                          color === s ? "border-white scale-110" : "border-transparent"
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label className="flex min-h-[40px] items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-2">
                      <span className="text-[#c4b1b9]">Base</span>
                      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-5 w-6 bg-transparent cursor-pointer" />
                    </label>
                    <label className="flex min-h-[40px] items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-2">
                      <span className="text-[#c4b1b9]">Accent</span>
                      <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-5 w-6 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                  <select
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value as PatternStyle)}
                    className="min-h-[44px] w-full rounded border border-[#35242d] bg-[#1e171c] px-2.5 text-xs text-white"
                  >
                    <option value="solid">Solid Color</option>
                    <option value="stripes">Horizontal Stripes</option>
                    <option value="camo">Camo Blobs</option>
                    <option value="gradient">Vertical Gradient</option>
                    <option value="checkers">Flannel Checkers</option>
                  </select>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => runPartFill("all")} className="min-h-[40px] rounded border border-[#3a2831] bg-[#221920] text-[11px] text-white hover:bg-[#2e222b]">
                      All
                    </button>
                    <button type="button" onClick={() => runPartFill("torso")} className="min-h-[40px] rounded border border-[#3a2831] bg-[#221920] text-[11px] text-white hover:bg-[#2e222b]">
                      {garment === "shirt" ? "Torso" : "Hips"}
                    </button>
                    <button type="button" onClick={() => runPartFill("limbs")} className="min-h-[40px] rounded border border-[#3a2831] bg-[#221920] text-[11px] text-white hover:bg-[#2e222b]">
                      {garment === "shirt" ? "Sleeves" : "Legs"}
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#2b1d24] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Brush Settings
                  </p>
                  <div className="flex justify-between text-[11px] text-[#cbd5e1]">
                    <span>Size</span>
                    <span className="font-mono">{brushSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={48}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    style={{ "--slider-accent": "#f43f5e" } as React.CSSProperties}
                    className="studio-slider w-full"
                  />
                  <div className="flex justify-between text-[11px] text-[#cbd5e1]">
                    <span>Opacity</span>
                    <span className="font-mono">{brushOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={brushOpacity}
                    onChange={(e) => setBrushOpacity(Number(e.target.value))}
                    style={{ "--slider-accent": "#f43f5e" } as React.CSSProperties}
                    className="studio-slider w-full"
                  />
                </div>
              </>
            )}

            {activeTab === "layers" && (
              <div className="space-y-3">
                <div className="space-y-2 rounded-lg border border-[#33222b] bg-[#1a1418] p-2.5">
                  <p className="text-[11px] font-semibold text-white flex items-center gap-1.5">
                    <Type className="h-3.5 w-3.5 text-[#f43f5e]" />
                    Add Text Layer
                  </p>
                  <input
                    type="text"
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Team name or #"
                    className="min-h-[40px] w-full rounded border border-[#3d2a34] bg-[#120e11] px-2.5 text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={newTextFont}
                      onChange={(e) => setNewTextFont(e.target.value as TextLayer["font"])}
                      className="col-span-1 min-h-[40px] rounded border border-[#3d2a34] bg-[#120e11] px-1.5 text-[11px] text-white"
                    >
                      <option value="condensed">Bold</option>
                      <option value="sans">Sans</option>
                      <option value="mono">Mono</option>
                      <option value="serif">Serif</option>
                    </select>
                    <input type="color" title="Text color" value={newTextColor} onChange={(e) => setNewTextColor(e.target.value)} className="h-10 w-full rounded bg-transparent cursor-pointer" />
                    <input type="color" title="Outline color" value={newTextStroke} onChange={(e) => setNewTextStroke(e.target.value)} className="h-10 w-full rounded bg-transparent cursor-pointer" />
                  </div>
                  <button
                    id="roblox-add-text-btn"
                    type="button"
                    onClick={handleAddText}
                    className="min-h-[44px] w-full rounded bg-[#f43f5e] text-xs font-semibold text-white hover:bg-[#fb7185]"
                  >
                    + Add Text to Canvas
                  </button>
                </div>

                {layersUi.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[#9c8791]">
                    No decals or text layers yet. Upload a logo or add text above.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {[...layersUi].reverse().map((layer) => (
                      <div
                        key={layer.id}
                        onClick={() => {
                          selectedIdRef.current = layer.id;
                          setSelectedId(layer.id);
                          toolRef.current = "select";
                          setTool("select");
                          scheduleFrame(false, false);
                        }}
                        className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-1 rounded border px-2 py-1 text-xs ${
                          selectedId === layer.id
                            ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                            : "border-[#32232b] bg-[#1a1418] text-[#cbd5e1]"
                        }`}
                      >
                        <span className="truncate font-medium">{layer.name}</span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button type="button" title="Bring Forward" aria-label="Bring forward" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 1); }} className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/10"><ArrowUp className="h-3 w-3" /></button>
                          <button type="button" title="Send Backward" aria-label="Send backward" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, -1); }} className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/10"><ArrowDown className="h-3 w-3" /></button>
                          <button
                            type="button"
                            title="Toggle Visibility"
                            aria-label="Toggle visibility"
                            onClick={(e) => {
                              e.stopPropagation();
                              syncLayers(
                                layersRef.current.map((l) =>
                                  l.id === layer.id ? { ...l, visible: !l.visible } : l
                                ),
                                undefined,
                                true
                              );
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded hover:bg-white/10"
                          >
                            {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            title="Delete Layer"
                            aria-label="Delete layer"
                            onClick={(e) => {
                              e.stopPropagation();
                              syncLayers(
                                layersRef.current.filter((l) => l.id !== layer.id),
                                selectedId === layer.id ? null : selectedId,
                                true
                              );
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded text-rose-400 hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === "cutouts" && (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Sleeve / Leg Cutouts
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5">
                    <button type="button" onClick={() => applyPreset("hoodie")} className="min-h-[44px] rounded border border-[#3a2831] bg-[#20181e] px-3 text-left text-xs text-white hover:border-[#f43f5e]">
                      Long Sleeve (Reset Full)
                    </button>
                    <button type="button" onClick={() => runSleeve("short")} className="min-h-[44px] rounded border border-[#3a2831] bg-[#20181e] px-3 text-left text-xs text-white hover:border-[#f43f5e]">
                      Short Sleeve (Cut Lower 52%)
                    </button>
                    <button type="button" onClick={() => runSleeve("tank")} className="min-h-[44px] rounded border border-[#3a2831] bg-[#20181e] px-3 text-left text-xs text-white hover:border-[#f43f5e]">
                      Tank / Sleeveless (Bare Arms)
                    </button>
                  </div>
                </div>

                <div className="border-t border-[#2b1d24] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Neckline / Collar Cutouts
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => runCollar("crew")} className="min-h-[44px] rounded border border-[#3a2831] bg-[#20181e] text-xs text-white hover:border-[#f43f5e]">
                      Crew Neck
                    </button>
                    <button type="button" onClick={() => runCollar("vneck")} className="min-h-[44px] rounded border border-[#3a2831] bg-[#20181e] text-xs text-white hover:border-[#f43f5e]">
                      V-Neck
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#2b1d24] pt-3">
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-3 text-xs text-white">
                    <span>Fabric Fold Shading</span>
                    <input type="checkbox" checked={showShading} onChange={(e) => setShowShading(e.target.checked)} className="h-4 w-4 accent-[#f43f5e]" />
                  </label>
                  <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-3 text-xs text-white">
                    <span>Mirror Right → Left Limb</span>
                    <input type="checkbox" checked={symmetry} onChange={(e) => setSymmetry(e.target.checked)} className="h-4 w-4 accent-[#f43f5e]" />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center 2D 585×559 Locked UV Canvas + Selected Layer Control Bar */}
        <div className={`${mobilePane === "2d" ? "flex" : "hidden"} xl:flex flex-col gap-3 p-3 sm:p-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2d2027] bg-[#181318] p-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "select", label: "Move/Resize", icon: MousePointer2 },
                  { id: "brush", label: "Brush", icon: Brush },
                  { id: "fill", label: "Fill", icon: PaintBucket },
                  { id: "eraser", label: "Erase", icon: Eraser },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  id={`roblox-tool-${id}`}
                  type="button"
                  onClick={() => {
                    toolRef.current = id;
                    setTool(id);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded border px-3 text-xs font-medium ${
                    tool === id
                      ? "border-[#f43f5e] bg-[#f43f5e]/20 text-white"
                      : "border-[#382931] bg-[#211a1f] text-[#c0aeb5] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#c4b1b9]">
              <div className="inline-flex items-center gap-1 rounded border border-[#382931] bg-[#140f13] p-0.5">
                <button
                  type="button"
                  aria-label="Zoom out UV canvas"
                  onClick={() => setUvZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  className="flex h-9 w-9 items-center justify-center rounded text-[#c0aeb5] hover:bg-[#241b22] hover:text-white"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setUvZoom(1)}
                  className="h-9 px-2 font-mono text-[11px] text-white hover:bg-[#241b22] rounded"
                >
                  {Math.round(uvZoom * 100)}%
                </button>
                <button
                  type="button"
                  aria-label="Zoom in UV canvas"
                  onClick={() => setUvZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                  className="flex h-9 w-9 items-center justify-center rounded text-[#c0aeb5] hover:bg-[#241b22] hover:text-white"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Fit UV canvas"
                  onClick={() => setUvZoom(1)}
                  className="flex h-9 items-center gap-1 px-2 rounded text-[#c0aeb5] hover:bg-[#241b22] hover:text-white"
                >
                  <Maximize2 className="h-3 w-3" />
                  Fit
                </button>
              </div>
              <label className="inline-flex min-h-[40px] items-center gap-1.5 cursor-pointer px-1">
                <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} className="h-4 w-4 accent-[#f43f5e]" />
                Guides
              </label>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-lg border border-[#2d2027] checker-bg p-3 overflow-auto touch-pan-x touch-pan-y">
            <canvas
              ref={displayCanvasRef}
              id="roblox-uv-canvas"
              width={ROBLOX_WIDTH}
              height={ROBLOX_HEIGHT}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{
                width: `${Math.round(ROBLOX_WIDTH * uvZoom)}px`,
                maxWidth: uvZoom <= 1 ? "100%" : "none",
              }}
              className={`h-auto rounded border border-[#3d2d35] shadow-md touch-none select-none ${
                tool === "select" ? "cursor-move" : "cursor-crosshair"
              }`}
            />
          </div>

          {/* Selected Layer Precision Control Bar */}
          {selectedLayer ? (
            <div
              id="roblox-layer-controls"
              aria-label="Selected Layer Controls"
              className="rounded-lg border border-[#4a2634] bg-[#181217] p-3.5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    Selected: <span className="text-[#fda4af]">{selectedLayer.name}</span>
                  </p>
                  <p className="font-mono text-[10px] text-[#b4a3ab]">
                    {Math.round(selectedLayer.w)}×{Math.round(selectedLayer.h)}px · x={Math.round(selectedLayer.x)}, y={Math.round(selectedLayer.y)} · {selectedDeg}°
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    id="roblox-lock-aspect-btn"
                    type="button"
                    onClick={() => setLockAspect((v) => !v)}
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded border px-2.5 text-[11px] font-medium ${
                      lockAspect
                        ? "border-[#f43f5e] bg-[#f43f5e]/20 text-white"
                        : "border-[#3a2831] bg-[#211a1f] text-[#b89fa9]"
                    }`}
                  >
                    {lockAspect ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    Lock Aspect
                  </button>
                  <button
                    id="roblox-snap-rotate-btn"
                    type="button"
                    onClick={() => setSnapRotate((v) => !v)}
                    className={`inline-flex min-h-[38px] items-center rounded border px-2.5 text-[11px] font-medium ${
                      snapRotate
                        ? "border-sky-400 bg-sky-500/20 text-sky-100"
                        : "border-[#3a2831] bg-[#211a1f] text-[#b89fa9]"
                    }`}
                  >
                    15° Snap
                  </button>
                </div>
              </div>

              {/* Scale, Rotation & Opacity Sliders */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#d6c5cc]">
                    <label htmlFor="roblox-scale-slider">Scale</label>
                    <span className="font-mono">{selectedScalePct}%</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      id="roblox-scale-minus"
                      type="button"
                      aria-label="Decrease scale"
                      onClick={() => setSelectedScale(selectedScalePct - 10, true)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#3a2831] bg-[#221a20] text-sm font-bold text-white hover:bg-[#30242c]"
                    >
                      -
                    </button>
                    <input
                      id="roblox-scale-slider"
                      type="range"
                      min={10}
                      max={300}
                      value={selectedScalePct}
                      onChange={(e) => setSelectedScale(Number(e.target.value), false)}
                      onPointerUp={(e) => setSelectedScale(Number((e.target as HTMLInputElement).value), true)}
                      style={{ "--slider-accent": "#f43f5e" } as React.CSSProperties}
                      className="studio-slider flex-1"
                    />
                    <button
                      id="roblox-scale-plus"
                      type="button"
                      aria-label="Increase scale"
                      onClick={() => setSelectedScale(selectedScalePct + 10, true)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-[#3a2831] bg-[#221a20] text-sm font-bold text-white hover:bg-[#30242c]"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#d6c5cc]">
                    <label htmlFor="roblox-rotate-slider">Rotation</label>
                    <button
                      id="roblox-rotate-reset"
                      type="button"
                      onClick={() => updateSelectedLayer((l) => ({ ...l, rotation: 0 }), true)}
                      className="font-mono text-[#fda4af] hover:underline"
                    >
                      {selectedDeg}° (Reset)
                    </button>
                  </div>
                  <input
                    id="roblox-rotate-slider"
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedDeg}
                    onChange={(e) => {
                      const raw = (Number(e.target.value) * Math.PI) / 180;
                      const rad = snapRotateRef.current ? snapAngleRad(raw, 15) : raw;
                      updateSelectedLayer((l) => ({ ...l, rotation: rad }), false);
                    }}
                    onPointerUp={(e) => {
                      const raw = (Number((e.target as HTMLInputElement).value) * Math.PI) / 180;
                      const rad = snapRotateRef.current ? snapAngleRad(raw, 15) : raw;
                      updateSelectedLayer((l) => ({ ...l, rotation: rad }), true);
                    }}
                    style={{ "--slider-accent": "#38bdf8" } as React.CSSProperties}
                    className="studio-slider mt-2 w-full"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#d6c5cc]">
                    <label htmlFor="roblox-opacity-slider">Opacity</label>
                    <span className="font-mono">{Math.round(selectedLayer.opacity * 100)}%</span>
                  </div>
                  <input
                    id="roblox-opacity-slider"
                    type="range"
                    min={10}
                    max={100}
                    value={Math.round(selectedLayer.opacity * 100)}
                    onChange={(e) =>
                      updateSelectedLayer((l) => ({ ...l, opacity: Number(e.target.value) / 100 }), false)
                    }
                    onPointerUp={(e) =>
                      updateSelectedLayer(
                        (l) => ({ ...l, opacity: Number((e.target as HTMLInputElement).value) / 100 }),
                        true
                      )
                    }
                    style={{ "--slider-accent": "#f43f5e" } as React.CSSProperties}
                    className="studio-slider mt-2 w-full"
                  />
                </div>
              </div>

              {/* 1-Tap UV Placement Presets */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#2d1e26] pt-2.5">
                <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-[#b4a3ab]">
                  Quick Place:
                </span>
                {PLACEMENT_PRESETS.map((panel) => (
                  <button
                    key={panel.id}
                    id={`roblox-place-${panel.id}`}
                    type="button"
                    onClick={() => {
                      updateSelectedLayer((l) => {
                        const fit = fitInsidePanel(l.baseW, l.baseH, panel);
                        return { ...l, ...fit };
                      }, true);
                      setStatus(`Centered "${selectedLayer.name}" inside ${panel.label}.`);
                    }}
                    className="min-h-[38px] rounded border border-[#3c2a33] bg-[#221920] px-2.5 text-[11px] font-medium text-[#f1dce4] hover:border-[#f43f5e] hover:text-white"
                  >
                    {panel.label}
                  </button>
                ))}
              </div>

              {/* Layer Stack Actions */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#2d1e26] pt-2.5">
                <button
                  type="button"
                  onClick={() => moveLayer(selectedLayer.id, 1)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded border border-[#382931] bg-[#211a1f] px-2.5 text-[11px] text-[#e2d4da] hover:bg-[#2d232b]"
                >
                  <ArrowUp className="h-3 w-3" />
                  Bring Forward
                </button>
                <button
                  type="button"
                  onClick={() => moveLayer(selectedLayer.id, -1)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded border border-[#382931] bg-[#211a1f] px-2.5 text-[11px] text-[#e2d4da] hover:bg-[#2d232b]"
                >
                  <ArrowDown className="h-3 w-3" />
                  Send Backward
                </button>
                <button
                  id="roblox-duplicate-btn"
                  type="button"
                  onClick={duplicateSelected}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded border border-[#382931] bg-[#211a1f] px-2.5 text-[11px] text-[#e2d4da] hover:bg-[#2d232b]"
                >
                  <Copy className="h-3 w-3" />
                  Duplicate
                </button>
                <button
                  id="roblox-delete-layer-btn"
                  type="button"
                  onClick={deleteSelected}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded border border-[#5c2535] bg-[#2a121a] px-2.5 text-[11px] font-medium text-[#fda4af] hover:bg-[#3a1824]"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-[#34242c] bg-[#140f13] px-3 py-2.5 text-[11px] text-[#b4a3ab]">
              Tip: Add a logo decal (or tap an existing decal/text layer in Move/Resize mode) to unlock Scale, Rotation, Opacity, and 1-tap Torso/Sleeve placement presets.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b4a3ab]">
            <span className="font-mono">{hoverLabel}</span>
            <span className="inline-flex items-center gap-1 text-[#f9a8d4]">
              <Sparkles className="h-3 w-3" />
              Guides auto-excluded on PNG export
            </span>
          </div>
        </div>

        {/* Right On-Demand 3D R6 Avatar + Pre-Flight Check */}
        <aside
          className={`${
            mobilePane === "3d" ? "flex" : "hidden"
          } ${show3DDesktop ? "xl:flex" : "xl:hidden"} flex-col gap-4 border-t border-[#2e1e25] bg-[#161115] p-4 xl:border-t-0 xl:border-l`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#f3e4ea]">
              <Layers className="h-3.5 w-3.5 text-[#f43f5e]" />
              3D R6 Avatar Preview
            </span>
            <span className="font-mono text-[10px] text-[#c0aeb5]">On-Demand · 360°</span>
          </div>

          <LazyRoblox3DPreview
            textureCanvasRef={compositeCanvasRef}
            garment={garment}
            skinColor="#e8c49a"
            refHandle={threeHandleRef}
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
            className="mt-auto flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#f43f5e] px-4 text-xs font-semibold text-white hover:bg-[#fb7185]"
          >
            <Download className="h-3.5 w-3.5" />
            Download Transparent 585×559 PNG
          </button>
        </aside>
      </div>

      <div className="rounded-b-xl border-t border-[#2e1e25] bg-[#0d0a0c] px-4 py-2 text-[11px] text-[#b4a3ab]">
        <span id="roblox-status">{status}</span>
      </div>
    </section>
  );
}
