/**
 * Pure geometry helpers for Roblox 585×559 UV layer transforms.
 * Zero DOM dependencies so every resize/anchor/preset invariant is unit-tested in Vitest.
 */

export type ResizeCorner = "nw" | "ne" | "se" | "sw";

export interface TransformState {
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number; // radians
}

export const MIN_LAYER_SIZE = 12;
export const MAX_LAYER_SIZE = 900;

export function cornerSigns(corner: ResizeCorner): { sx: number; sy: number } {
  return {
    sx: corner === "ne" || corner === "se" ? 1 : -1,
    sy: corner === "sw" || corner === "se" ? 1 : -1,
  };
}

/**
 * Returns the world-space coordinates of a given corner for a rotated box.
 */
export function getCornerWorld(
  box: TransformState,
  corner: ResizeCorner
): { x: number; y: number } {
  const { sx, sy } = cornerSigns(corner);
  const cos = Math.cos(box.rotation);
  const sin = Math.sin(box.rotation);
  const lx = (sx * box.w) / 2;
  const ly = (sy * box.h) / 2;
  return {
    x: box.x + lx * cos - ly * sin,
    y: box.y + lx * sin + ly * cos,
  };
}

export function oppositeCorner(corner: ResizeCorner): ResizeCorner {
  switch (corner) {
    case "nw":
      return "se";
    case "ne":
      return "sw";
    case "se":
      return "nw";
    case "sw":
      return "ne";
  }
}

/**
 * Resizes a rotated box by dragging one corner while locking the opposite corner
 * firmly in world space (zero jump, zero drift, zero flip/inversion).
 */
export function resizeFromCornerAnchored(opts: {
  start: TransformState;
  corner: ResizeCorner;
  pointerX: number;
  pointerY: number;
  lockAspect: boolean;
  minSize?: number;
  maxSize?: number;
}): TransformState {
  const { start, corner, pointerX, pointerY, lockAspect } = opts;
  const minSize = opts.minSize ?? MIN_LAYER_SIZE;
  const maxSize = opts.maxSize ?? MAX_LAYER_SIZE;

  const anchor = getCornerWorld(start, oppositeCorner(corner));
  const { sx, sy } = cornerSigns(corner);
  const cos = Math.cos(start.rotation);
  const sin = Math.sin(start.rotation);

  // Project vector (pointer - anchor) into local unrotated box frame
  const vx = pointerX - anchor.x;
  const vy = pointerY - anchor.y;
  const lx = vx * cos + vy * sin;
  const ly = -vx * sin + vy * cos;

  // Signed extents strictly positive toward dragged corner (prevents inversion)
  let newW = Math.max(minSize, Math.min(maxSize, sx * lx));
  let newH = Math.max(minSize, Math.min(maxSize, sy * ly));

  if (lockAspect && start.w > 0 && start.h > 0) {
    // Orthogonal projection onto start aspect diagonal feels smooth at all drag angles
    const rawW = Math.max(0, sx * lx);
    const rawH = Math.max(0, sy * ly);
    const denom = start.w * start.w + start.h * start.h;
    const minScale = Math.max(minSize / start.w, minSize / start.h);
    const maxScale = Math.min(maxSize / start.w, maxSize / start.h);
    const rawScale = (rawW * start.w + rawH * start.h) / denom;
    const scale = Math.max(minScale, Math.min(maxScale, rawScale));
    newW = start.w * scale;
    newH = start.h * scale;
  }

  // Recompute center strictly relative to the fixed opposite anchor
  const cx = anchor.x + ((sx * newW) / 2) * cos - ((sy * newH) / 2) * sin;
  const cy = anchor.y + ((sx * newW) / 2) * sin + ((sy * newH) / 2) * cos;

  return {
    x: cx,
    y: cy,
    w: newW,
    h: newH,
    rotation: start.rotation,
  };
}

/**
 * Snaps an angle in radians to nearest increment when snapDeg > 0 (e.g. 15°).
 */
export function snapAngleRad(rad: number, snapDeg = 15): number {
  const step = (snapDeg * Math.PI) / 180;
  return Math.round(rad / step) * step;
}

export type PlacementPresetId = "frontTorso" | "backTorso" | "leftSleeve" | "rightSleeve";

export interface PlacementPanel {
  id: PlacementPresetId;
  label: string;
  cx: number;
  cy: number;
  maxW: number;
  maxH: number;
}

export const PLACEMENT_PRESETS: PlacementPanel[] = [
  { id: "frontTorso", label: "Center Front Torso", cx: 295, cy: 138, maxW: 108, maxH: 108 },
  { id: "backTorso", label: "Center Back", cx: 491, cy: 138, maxW: 108, maxH: 108 },
  { id: "leftSleeve", label: "Left Sleeve", cx: 340, cy: 419, maxW: 54, maxH: 108 },
  { id: "rightSleeve", label: "Right Sleeve", cx: 249, cy: 419, maxW: 54, maxH: 108 },
];

export function fitInsidePanel(
  baseW: number,
  baseH: number,
  panel: PlacementPanel
): { x: number; y: number; w: number; h: number; rotation: number } {
  const safeW = Math.max(1, baseW);
  const safeH = Math.max(1, baseH);
  const scale = Math.min(panel.maxW / safeW, panel.maxH / safeH);
  return {
    x: panel.cx,
    y: panel.cy,
    w: Math.max(MIN_LAYER_SIZE, Math.round(safeW * scale)),
    h: Math.max(MIN_LAYER_SIZE, Math.round(safeH * scale)),
    rotation: 0,
  };
}
