"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Brush,
  CheckCircle2,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  MousePointer2,
  PaintBucket,
  Redo2,
  Sparkles,
  Trash2,
  Type,
  Undo2,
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
import { Roblox3DPreview, type Roblox3DHandle } from "./Roblox3DPreview";

type ToolMode = "select" | "brush" | "fill" | "eraser";
type TabId = "design" | "layers" | "cutouts";

interface BaseLayerItem {
  id: string;
  name: string;
  visible: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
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

type DragMode =
  | { type: "move"; layerId: string; offsetX: number; offsetY: number }
  | { type: "resize"; layerId: string; startW: number; startH: number; cx: number; cy: number; startDist: number }
  | { type: "rotate"; layerId: string; cx: number; cy: number };

const SWATCHES = ["#111827", "#e11d48", "#38bdf8", "#10b981", "#f59e0b", "#f8fafc", "#6366f1", "#ec4899"];

const FONT_CSS: Record<TextLayer["font"], string> = {
  sans: "800 44px Inter, system-ui, sans-serif",
  condensed: "900 48px Impact, 'Arial Narrow', sans-serif",
  mono: "700 40px ui-monospace, SFMono-Regular, monospace",
  serif: "700 44px Georgia, serif",
};

const HANDLE_RADIUS = 7;

export function RobloxShirtStudio() {
  // Offscreen canonical canvases (export reads compositeCanvasRef -> ZERO guides baked into PNG!)
  const paintCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shadingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const decalInputRef = useRef<HTMLInputElement | null>(null);
  const threeHandleRef = useRef<Roblox3DHandle | null>(null);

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
  const paintingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const rafRef = useRef<number | null>(null);

  // 20-step Undo/Redo history of paintCanvas snapshots
  const historyRef = useRef<ImageData[]>([]);
  const historyIdxRef = useRef(-1);

  const [garment, setGarment] = useState<RobloxGarment>("shirt");
  const [activeTab, setActiveTab] = useState<TabId>("design");
  const [tool, setTool] = useState<ToolMode>("brush");
  const [color, setColor] = useState("#e11d48");
  const [accentColor, setAccentColor] = useState("#0f172a");
  const [pattern, setPattern] = useState<PatternStyle>("solid");
  const [brushSize, setBrushSize] = useState(14);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [showGuides, setShowGuides] = useState(true);
  const [showShading, setShowShading] = useState(true);
  const [symmetry, setSymmetry] = useState(true);
  const [layersUi, setLayersUi] = useState<OverlayLayer[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newText, setNewText] = useState("ROBLOX");
  const [newTextFont, setNewTextFont] = useState<TextLayer["font"]>("condensed");
  const [newTextColor, setNewTextColor] = useState("#ffffff");
  const [newTextStroke, setNewTextStroke] = useState("#0f172a");
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hoverLabel, setHoverLabel] = useState("Hover any UV panel to inspect coordinates");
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
  const [status, setStatus] = useState("Choose a preset, upload a draggable logo decal, or paint directly on the UV canvas.");

  const syncUiRefs = () => {
    toolRef.current = tool;
    showGuidesRef.current = showGuides;
    showShadingRef.current = showShading;
    garmentRef.current = garment;
    colorRef.current = color;
    brushSizeRef.current = brushSize;
    brushOpacityRef.current = brushOpacity / 100;
    symmetryRef.current = symmetry;
  };
  useEffect(syncUiRefs, [tool, showGuides, showShading, garment, color, brushSize, brushOpacity, symmetry]);

  const updateUndoFlags = () => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  };

  const pushPaintSnapshot = useCallback(() => {
    const paint = paintCanvasRef.current;
    if (!paint) return;
    const snap = paint.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    historyRef.current = historyRef.current.slice(0, historyIdxRef.current + 1);
    historyRef.current.push(snap);
    if (historyRef.current.length > 20) historyRef.current.shift();
    historyIdxRef.current = historyRef.current.length - 1;
    updateUndoFlags();
  }, []);

  /**
   * Draws composite output strictly clipped to 18 official Roblox UV islands
   * (drives BOTH 3D CanvasTexture AND 585×559 PNG download!), then draws UI guides & handles on displayCanvas.
   */
  const renderFrameImmediate = useCallback((runValidation = false) => {
    const paint = paintCanvasRef.current;
    const comp = compositeCanvasRef.current;
    const disp = displayCanvasRef.current;
    if (!paint || !comp || !disp) return;

    const cCtx = comp.getContext("2d", { willReadFrequently: true })!;
    cCtx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    cCtx.drawImage(paint, 0, 0);

    // Draw visible overlay decal & text layers
    for (const layer of layersRef.current) {
      if (!layer.visible) continue;
      cCtx.save();
      cCtx.translate(layer.x, layer.y);
      cCtx.rotate(layer.rotation);
      if (layer.kind === "decal") {
        cCtx.drawImage(layer.image, -layer.w / 2, -layer.h / 2, layer.w, layer.h);
      } else {
        cCtx.font = FONT_CSS[layer.font];
        cCtx.textAlign = "center";
        cCtx.textBaseline = "middle";
        const scaleX = layer.w / Math.max(1, cCtx.measureText(layer.text).width);
        const scaleY = layer.h / 44;
        const uniform = Math.max(0.2, Math.min(scaleX, scaleY));
        cCtx.scale(uniform, uniform);
        cCtx.lineJoin = "round";
        cCtx.lineWidth = 6;
        cCtx.strokeStyle = layer.stroke;
        cCtx.strokeText(layer.text, 0, 0);
        cCtx.fillStyle = layer.color;
        cCtx.fillText(layer.text, 0, 0);
      }
      cCtx.restore();
    }

    // Optional built-in fabric fold shading overlay (source-atop so transparent skin stays untouched!)
    if (showShadingRef.current && shadingCanvasRef.current) {
      cCtx.save();
      cCtx.globalCompositeOperation = "source-atop";
      cCtx.drawImage(shadingCanvasRef.current, 0, 0);
      cCtx.restore();
    }

    // Strictly enforce 0 dead-space pixel leakage via a SINGLE union path mask
    cCtx.save();
    cCtx.globalCompositeOperation = "destination-in";
    cCtx.fillStyle = "#ffffff";
    cCtx.beginPath();
    for (const r of ROBLOX_UV_RECTS) {
      cCtx.rect(r.x, r.y, r.w, r.h);
    }
    cCtx.fill();
    cCtx.restore();

    // Sync 3D mannequin texture on rAF (zero React re-renders!)
    threeHandleRef.current?.markTextureDirty();

    // Now render editor display canvas (shaded dead space + composite + UV labels + transform gizmo)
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

    // Transform selection box & corner/rotate handles for selected decal/text layer
    const sel = layersRef.current.find((l) => l.id === selectedIdRef.current && l.visible);
    if (sel) {
      dCtx.save();
      dCtx.translate(sel.x, sel.y);
      dCtx.rotate(sel.rotation);
      dCtx.strokeStyle = "#f43f5e";
      dCtx.lineWidth = 1.6;
      dCtx.setLineDash([4, 3]);
      dCtx.strokeRect(-sel.w / 2, -sel.h / 2, sel.w, sel.h);
      dCtx.setLineDash([]);

      // Stem + rotation handle at top center
      dCtx.beginPath();
      dCtx.moveTo(0, -sel.h / 2);
      dCtx.lineTo(0, -sel.h / 2 - 20);
      dCtx.stroke();
      dCtx.fillStyle = "#38bdf8";
      dCtx.strokeStyle = "#090b10";
      dCtx.lineWidth = 1.5;
      dCtx.beginPath();
      dCtx.arc(0, -sel.h / 2 - 20, HANDLE_RADIUS, 0, Math.PI * 2);
      dCtx.fill();
      dCtx.stroke();

      // 4 corner resize handles
      const corners = [
        [-sel.w / 2, -sel.h / 2],
        [sel.w / 2, -sel.h / 2],
        [sel.w / 2, sel.h / 2],
        [-sel.w / 2, sel.h / 2],
      ];
      dCtx.fillStyle = "#f8fafc";
      for (const [cx, cy] of corners) {
        dCtx.beginPath();
        dCtx.arc(cx, cy, HANDLE_RADIUS - 1, 0, Math.PI * 2);
        dCtx.fill();
        dCtx.stroke();
      }
      dCtx.restore();
    }

    if (runValidation) {
      const raw = cCtx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
      setReport(validateRobloxBuffer(raw.data, ROBLOX_WIDTH, ROBLOX_HEIGHT));
    }
  }, []);

  const scheduleFrame = useCallback(
    (runValidation = false) => {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        renderFrameImmediate(runValidation);
      });
    },
    [renderFrameImmediate]
  );

  // One-time initialization of canonical canvases + default Hoodie preset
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
    pushPaintSnapshot();
    renderFrameImmediate(true);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [pushPaintSnapshot, renderFrameImmediate]);

  useEffect(() => {
    scheduleFrame(false);
  }, [showGuides, showShading, garment, scheduleFrame]);

  const handleUndo = useCallback(() => {
    if (historyIdxRef.current <= 0 || !paintCanvasRef.current) return;
    historyIdxRef.current -= 1;
    paintCanvasRef.current.getContext("2d")!.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    updateUndoFlags();
    renderFrameImmediate(true);
  }, [renderFrameImmediate]);

  const handleRedo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1 || !paintCanvasRef.current) return;
    historyIdxRef.current += 1;
    paintCanvasRef.current.getContext("2d")!.putImageData(historyRef.current[historyIdxRef.current], 0, 0);
    updateUndoFlags();
    renderFrameImmediate(true);
  }, [renderFrameImmediate]);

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
    return {
      x: ((e.clientX - rect.left) / rect.width) * ROBLOX_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * ROBLOX_HEIGHT,
    };
  };

  // Hit-test layer handles in local rotated space (zero React state!)
  const hitTestLayers = (pt: { x: number; y: number }): DragMode | null => {
    const sel = layersRef.current.find((l) => l.id === selectedIdRef.current && l.visible);
    if (sel) {
      const dx = pt.x - sel.x;
      const dy = pt.y - sel.y;
      const cos = Math.cos(-sel.rotation);
      const sin = Math.sin(-sel.rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      // Rotate knob check
      if (Math.hypot(lx, ly - (-sel.h / 2 - 20)) <= HANDLE_RADIUS + 6) {
        return { type: "rotate", layerId: sel.id, cx: sel.x, cy: sel.y };
      }

      // Corner resize check
      const corners = [
        [-sel.w / 2, -sel.h / 2],
        [sel.w / 2, -sel.h / 2],
        [sel.w / 2, sel.h / 2],
        [-sel.w / 2, sel.h / 2],
      ];
      for (const [cx, cy] of corners) {
        if (Math.hypot(lx - cx, ly - cy) <= HANDLE_RADIUS + 6) {
          return {
            type: "resize",
            layerId: sel.id,
            startW: sel.w,
            startH: sel.h,
            cx: sel.x,
            cy: sel.y,
            startDist: Math.max(8, Math.hypot(pt.x - sel.x, pt.y - sel.y)),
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
      if (Math.abs(lx) <= l.w / 2 + 4 && Math.abs(ly) <= l.h / 2 + 4) {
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
        const target = ROBLOX_UV_RECTS.find((r) => r.id === fromRect.id.replace("right_limb_", "left_limb_"));
        if (target) {
          ctx.beginPath();
          ctx.moveTo(target.x + (target.w - (from.x - fromRect.x)), target.y + (from.y - fromRect.y));
          ctx.lineTo(target.x + (target.w - (to.x - fromRect.x)), target.y + (to.y - fromRect.y));
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    scheduleFrame(false);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getUvCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);

    // Select/Transform mode OR direct click on an existing overlay layer handle
    if (toolRef.current === "select") {
      const hit = hitTestLayers(pt);
      if (hit) {
        dragRef.current = hit;
        selectedIdRef.current = hit.layerId;
        setSelectedId(hit.layerId);
        scheduleFrame(false);
      } else {
        selectedIdRef.current = null;
        setSelectedId(null);
        scheduleFrame(false);
      }
      return;
    }

    if (toolRef.current === "fill") {
      const rect = findUvRectAt(Math.floor(pt.x), Math.floor(pt.y));
      if (!rect || !paintCanvasRef.current) {
        setStatus("Click inside one of the 18 UV panels to fill it.");
        return;
      }
      const ctx = paintCanvasRef.current.getContext("2d")!;
      ctx.fillStyle = colorRef.current;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      if (symmetryRef.current && rect.group === "rightLimb") {
        const pair = ROBLOX_UV_RECTS.find((r) => r.id === rect.id.replace("right_limb_", "left_limb_"));
        if (pair) ctx.fillRect(pair.x, pair.y, pair.w, pair.h);
      }
      pushPaintSnapshot();
      renderFrameImmediate(true);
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
        const curDist = Math.max(8, Math.hypot(pt.x - drag.cx, pt.y - drag.cy));
        const ratio = Math.max(0.2, Math.min(4, curDist / drag.startDist));
        layer.w = Math.round(drag.startW * ratio);
        layer.h = Math.round(drag.startH * ratio);
      } else if (drag.type === "rotate") {
        layer.rotation = Math.atan2(pt.y - drag.cy, pt.x - drag.cx) + Math.PI / 2;
      }
      scheduleFrame(false);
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
      pushPaintSnapshot();
      renderFrameImmediate(true);
    }
    if (dragRef.current) {
      dragRef.current = null;
      setLayersUi([...layersRef.current]);
      renderFrameImmediate(true);
    }
  };

  const syncLayers = (next: OverlayLayer[], selectId?: string | null) => {
    layersRef.current = next;
    setLayersUi([...next]);
    if (selectId !== undefined) {
      selectedIdRef.current = selectId;
      setSelectedId(selectId);
    }
    renderFrameImmediate(true);
  };

  const addDecalFromUrl = (url: string, label: string) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const w = aspect >= 1 ? 82 : Math.round(82 * aspect);
      const h = aspect >= 1 ? Math.round(82 / aspect) : 82;
      const layer: DecalLayer = {
        id: `decal-${Date.now()}`,
        kind: "decal",
        name: label,
        image: img,
        visible: true,
        x: 295, // Centered on Torso Front (231+64, 74+64)
        y: 138,
        w,
        h,
        rotation: 0,
      };
      toolRef.current = "select";
      setTool("select");
      syncLayers([...layersRef.current, layer], layer.id);
      setStatus("Decal added to Torso Front — drag to move, corners to resize, blue knob to rotate.");
    };
    img.src = url;
  };

  const handleUploadDecal = (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    addDecalFromUrl(url, file.name.slice(0, 18));
  };

  const handleAddText = () => {
    const clean = newText.trim() || "GG";
    const layer: TextLayer = {
      id: `text-${Date.now()}`,
      kind: "text",
      name: `"${clean.slice(0, 12)}"`,
      text: clean,
      color: newTextColor,
      stroke: newTextStroke,
      font: newTextFont,
      visible: true,
      x: 491, // Torso Back center (427+64) or easy drag to front
      y: 124,
      w: 110,
      h: 40,
      rotation: 0,
    };
    toolRef.current = "select";
    setTool("select");
    syncLayers([...layersRef.current, layer], layer.id);
    setStatus("Text layer added on Torso Back — drag anywhere on the UV map or resize with corner handles.");
  };

  const applyPreset = (presetId: OutfitPresetId) => {
    if (!paintCanvasRef.current) return;
    renderOutfitPreset(paintCanvasRef.current, presetId, garment);
    pushPaintSnapshot();
    renderFrameImmediate(true);
    setStatus(`Applied ${presetId} starter preset (${garment}).`);
  };

  const runPartFill = (target: FillTarget) => {
    if (!paintCanvasRef.current) return;
    applyPartFill(paintCanvasRef.current, target, color, accentColor, pattern);
    pushPaintSnapshot();
    renderFrameImmediate(true);
    setStatus(`Filled ${target} with ${pattern} pattern.`);
  };

  const runSleeve = (preset: SleevePreset) => {
    if (!paintCanvasRef.current) return;
    applySleeveCutout(paintCanvasRef.current, preset);
    pushPaintSnapshot();
    renderFrameImmediate(true);
    setStatus(`Applied ${preset} sleeve cutout (transparent skin shows beneath).`);
  };

  const runCollar = (collar: CollarPreset) => {
    if (!paintCanvasRef.current) return;
    applyCollarCutout(paintCanvasRef.current, collar);
    pushPaintSnapshot();
    renderFrameImmediate(true);
    setStatus(`Cut ${collar} neckline transparent on torso.`);
  };

  const moveLayer = (id: string, delta: number) => {
    const arr = [...layersRef.current];
    const idx = arr.findIndex((l) => l.id === id);
    const nextIdx = idx + delta;
    if (idx < 0 || nextIdx < 0 || nextIdx >= arr.length) return;
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    syncLayers(arr);
  };

  const handleDownload = () => {
    const comp = compositeCanvasRef.current;
    if (!comp) return;
    // Guarantee zero dead-space leakage on final exported PNG
    const out = document.createElement("canvas");
    out.width = ROBLOX_WIDTH;
    out.height = ROBLOX_HEIGHT;
    const oCtx = out.getContext("2d", { willReadFrequently: true })!;
    oCtx.drawImage(comp, 0, 0);
    const img = oCtx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    const clipped = clipToUvIslands(img.data, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    oCtx.putImageData(
      new ImageData(new Uint8ClampedArray(clipped), ROBLOX_WIDTH, ROBLOX_HEIGHT),
      0,
      0
    );

    out.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `roblox-classic-${garment}-585x559.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setStatus(`Downloaded exact ${ROBLOX_WIDTH}×${ROBLOX_HEIGHT} transparent PNG (${blob.size.toLocaleString()} bytes) — ready for Creator Hub.`);
    }, "image/png");
  };

  return (
    <section
      aria-label="Roblox 585x559 UV Template Studio"
      className="rounded-xl border border-[#3a222b] bg-[#110f12] overflow-hidden"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2e1e25] bg-[#181317] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="roblox-sample-btn"
            type="button"
            onClick={() => applyPreset("hoodie")}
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
            onChange={(e) => handleUploadDecal(e.target.files?.[0])}
          />
          <button
            id="roblox-upload-decal-btn"
            type="button"
            onClick={() => decalInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#42323a] bg-[#221b20] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2d242a]"
          >
            <Upload className="h-3.5 w-3.5" />
            Add Logo / Decal
          </button>
          <button
            id="roblox-sample-decal-btn"
            type="button"
            onClick={() => addDecalFromUrl("/samples/emote-frog.png", "Frog Badge")}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#3b2c33] bg-[#1b1519] px-2.5 py-1.5 text-xs text-[#e2d4da] hover:bg-[#261d22]"
          >
            + Sample Decal
          </button>
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="rounded border border-[#382931] bg-[#211a1f] p-1.5 text-[#cbd5e1] disabled:opacity-35 hover:bg-[#2c2228]"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="rounded border border-[#382931] bg-[#211a1f] p-1.5 text-[#cbd5e1] disabled:opacity-35 hover:bg-[#2c2228]"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="inline-flex rounded-md border border-[#3a2831] bg-[#110d10] p-0.5">
          <button
            id="roblox-garment-shirt"
            type="button"
            onClick={() => {
              garmentRef.current = "shirt";
              setGarment("shirt");
              if (paintCanvasRef.current) renderOutfitPreset(paintCanvasRef.current, "hoodie", "shirt");
              pushPaintSnapshot();
              renderFrameImmediate(true);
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
              garmentRef.current = "pants";
              setGarment("pants");
              if (paintCanvasRef.current) renderOutfitPreset(paintCanvasRef.current, "hoodie", "pants");
              pushPaintSnapshot();
              renderFrameImmediate(true);
            }}
            className={`rounded px-3 py-1 text-xs font-medium ${
              garment === "pants" ? "bg-[#f43f5e] text-white" : "text-[#b89fa9] hover:text-white"
            }`}
          >
            Classic Pants
          </button>
        </div>
      </div>

      {/* Main 3-Column Studio Grid: Controls Drawer | 2D UV Canvas | Live 3D R6 Avatar */}
      <div className="grid grid-cols-1 xl:grid-cols-[270px_1fr_330px]">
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
                className={`py-2.5 transition-colors ${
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
                        className="rounded border border-[#3a2831] bg-[#20181e] py-1.5 text-[11px] font-medium capitalize text-[#e2d4da] hover:border-[#f43f5e] hover:text-white"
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
                  <div className="flex flex-wrap gap-1.5">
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
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label className="flex items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-2 py-1">
                      <span className="text-[#c4b1b9]">Base</span>
                      <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-4 w-5 bg-transparent cursor-pointer" />
                    </label>
                    <label className="flex items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-2 py-1">
                      <span className="text-[#c4b1b9]">Accent</span>
                      <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="h-4 w-5 bg-transparent cursor-pointer" />
                    </label>
                  </div>
                  <select
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value as PatternStyle)}
                    className="w-full rounded border border-[#35242d] bg-[#1e171c] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="solid">Solid Color</option>
                    <option value="stripes">Horizontal Stripes</option>
                    <option value="camo">Camo Blobs</option>
                    <option value="gradient">Vertical Gradient</option>
                    <option value="checkers">Flannel Checkers</option>
                  </select>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button type="button" onClick={() => runPartFill("all")} className="rounded border border-[#3a2831] bg-[#221920] py-1.5 text-[11px] text-white hover:bg-[#2e222b]">
                      All
                    </button>
                    <button type="button" onClick={() => runPartFill("torso")} className="rounded border border-[#3a2831] bg-[#221920] py-1.5 text-[11px] text-white hover:bg-[#2e222b]">
                      {garment === "shirt" ? "Torso" : "Hips"}
                    </button>
                    <button type="button" onClick={() => runPartFill("limbs")} className="rounded border border-[#3a2831] bg-[#221920] py-1.5 text-[11px] text-white hover:bg-[#2e222b]">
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
                    className="w-full rounded border border-[#3d2a34] bg-[#120e11] px-2.5 py-1.5 text-xs text-white"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={newTextFont}
                      onChange={(e) => setNewTextFont(e.target.value as TextLayer["font"])}
                      className="col-span-1 rounded border border-[#3d2a34] bg-[#120e11] px-1.5 py-1 text-[11px] text-white"
                    >
                      <option value="condensed">Bold</option>
                      <option value="sans">Sans</option>
                      <option value="mono">Mono</option>
                      <option value="serif">Serif</option>
                    </select>
                    <input type="color" title="Text color" value={newTextColor} onChange={(e) => setNewTextColor(e.target.value)} className="h-7 w-full rounded bg-transparent cursor-pointer" />
                    <input type="color" title="Outline color" value={newTextStroke} onChange={(e) => setNewTextStroke(e.target.value)} className="h-7 w-full rounded bg-transparent cursor-pointer" />
                  </div>
                  <button
                    id="roblox-add-text-btn"
                    type="button"
                    onClick={handleAddText}
                    className="w-full rounded bg-[#f43f5e] py-1.5 text-xs font-semibold text-white hover:bg-[#fb7185]"
                  >
                    + Add Text to Canvas
                  </button>
                </div>

                {layersUi.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[#9c8791]">
                    No decals or text layers yet. Add a logo or text above — then drag, resize &amp; rotate on the UV map.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {[...layersUi].reverse().map((layer) => (
                      <div
                        key={layer.id}
                        onClick={() => {
                          selectedIdRef.current = layer.id;
                          setSelectedId(layer.id);
                          setTool("select");
                          scheduleFrame(false);
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-1 rounded border px-2 py-1.5 text-xs ${
                          selectedId === layer.id
                            ? "border-[#f43f5e] bg-[#f43f5e]/15 text-white"
                            : "border-[#32232b] bg-[#1a1418] text-[#cbd5e1]"
                        }`}
                      >
                        <span className="truncate font-medium">{layer.name}</span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button type="button" title="Move Up" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, 1); }} className="p-1 hover:text-white"><ArrowUp className="h-3 w-3" /></button>
                          <button type="button" title="Move Down" onClick={(e) => { e.stopPropagation(); moveLayer(layer.id, -1); }} className="p-1 hover:text-white"><ArrowDown className="h-3 w-3" /></button>
                          <button
                            type="button"
                            title="Toggle Visibility"
                            onClick={(e) => {
                              e.stopPropagation();
                              syncLayers(
                                layersRef.current.map((l) =>
                                  l.id === layer.id ? { ...l, visible: !l.visible } : l
                                )
                              );
                            }}
                            className="p-1 hover:text-white"
                          >
                            {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                          </button>
                          <button
                            type="button"
                            title="Delete Layer"
                            onClick={(e) => {
                              e.stopPropagation();
                              syncLayers(
                                layersRef.current.filter((l) => l.id !== layer.id),
                                selectedId === layer.id ? null : selectedId
                              );
                            }}
                            className="p-1 text-rose-400 hover:text-rose-300"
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
                    <button type="button" onClick={() => applyPreset("hoodie")} className="rounded border border-[#3a2831] bg-[#20181e] px-3 py-2 text-left text-xs text-white hover:border-[#f43f5e]">
                      Long Sleeve (Reset Full)
                    </button>
                    <button type="button" onClick={() => runSleeve("short")} className="rounded border border-[#3a2831] bg-[#20181e] px-3 py-2 text-left text-xs text-white hover:border-[#f43f5e]">
                      Short Sleeve (Cut Lower 52%)
                    </button>
                    <button type="button" onClick={() => runSleeve("tank")} className="rounded border border-[#3a2831] bg-[#20181e] px-3 py-2 text-left text-xs text-white hover:border-[#f43f5e]">
                      Tank / Sleeveless (Bare Arms)
                    </button>
                  </div>
                </div>

                <div className="border-t border-[#2b1d24] pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b89fa9]">
                    Neckline / Collar Cutouts
                  </p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => runCollar("crew")} className="rounded border border-[#3a2831] bg-[#20181e] py-2 text-xs text-white hover:border-[#f43f5e]">
                      Crew Neck
                    </button>
                    <button type="button" onClick={() => runCollar("vneck")} className="rounded border border-[#3a2831] bg-[#20181e] py-2 text-xs text-white hover:border-[#f43f5e]">
                      V-Neck
                    </button>
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#2b1d24] pt-3">
                  <label className="flex cursor-pointer items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-3 py-2 text-xs text-white">
                    <span>Fabric Fold Shading</span>
                    <input type="checkbox" checked={showShading} onChange={(e) => setShowShading(e.target.checked)} className="h-4 w-4 accent-[#f43f5e]" />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between rounded border border-[#35242d] bg-[#1e171c] px-3 py-2 text-xs text-white">
                    <span>Mirror Right → Left Limb</span>
                    <input type="checkbox" checked={symmetry} onChange={(e) => setSymmetry(e.target.checked)} className="h-4 w-4 accent-[#f43f5e]" />
                  </label>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Center 2D 585×559 Locked UV Canvas */}
        <div className="flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2d2027] bg-[#181318] px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "select", label: "Move/Resize", icon: MousePointer2 },
                  { id: "brush", label: "Brush", icon: Brush },
                  { id: "fill", label: "Fill Panel", icon: PaintBucket },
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
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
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

            <div className="flex items-center gap-3 text-[11px] text-[#c4b1b9]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} className="accent-[#f43f5e]" />
                UV Guides
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!paintCanvasRef.current) return;
                  paintCanvasRef.current.getContext("2d")!.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
                  pushPaintSnapshot();
                  syncLayers([], null);
                  setStatus("Cleared canvas to transparent 585×559 PNG.");
                }}
                title="Clear all"
                className="rounded border border-[#382931] bg-[#211a1f] p-1 text-[#c0aeb5] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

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
              className={`w-full max-w-[585px] h-auto rounded border border-[#3d2d35] shadow-2xl touch-none select-none ${
                tool === "select" ? "cursor-move" : "cursor-crosshair"
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#b4a3ab]">
            <span className="font-mono">{hoverLabel}</span>
            <span className="inline-flex items-center gap-1 text-[#f9a8d4]">
              <Sparkles className="h-3 w-3" />
              Guides auto-excluded on PNG export
            </span>
          </div>
        </div>

        {/* Right 60fps 3D R6 Avatar + Pre-Flight Check */}
        <aside className="flex flex-col gap-4 border-t border-[#2e1e25] bg-[#161115] p-4 xl:border-t-0 xl:border-l">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#f3e4ea]">
              <Layers className="h-3.5 w-3.5 text-[#f43f5e]" />
              3D R6 Avatar Preview
            </span>
            <span className="font-mono text-[10px] text-[#c0aeb5]">Drag 360°</span>
          </div>

          <Roblox3DPreview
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
