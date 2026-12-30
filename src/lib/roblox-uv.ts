/**
 * Exact Roblox Classic Shirt & Pants 585×559 PNG UV Map coordinates.
 * Source layout verified against Roblox Creator Hub / Classic Clothing R6 & R15 specs.
 */

export const ROBLOX_WIDTH = 585;
export const ROBLOX_HEIGHT = 559;

export type RobloxGarment = "shirt" | "pants";

export type RobloxFaceId =
  | "torso_top"
  | "torso_bottom"
  | "torso_front"
  | "torso_back"
  | "torso_right"
  | "torso_left"
  | "right_limb_left"
  | "right_limb_back"
  | "right_limb_right"
  | "right_limb_front"
  | "right_limb_top"
  | "right_limb_bottom"
  | "left_limb_front"
  | "left_limb_left"
  | "left_limb_back"
  | "left_limb_right"
  | "left_limb_top"
  | "left_limb_bottom";

export interface UvRect {
  id: RobloxFaceId;
  group: "torso" | "rightLimb" | "leftLimb";
  shirtLabel: string;
  pantsLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  guideColor: string;
}

export const ROBLOX_UV_RECTS: UvRect[] = [
  // Torso (or Waist/Hips for pants)
  { id: "torso_top", group: "torso", shirtLabel: "Torso Top", pantsLabel: "Waist Top", x: 231, y: 8, w: 128, h: 64, guideColor: "#f43f5e" },
  { id: "torso_right", group: "torso", shirtLabel: "Torso R-Side", pantsLabel: "Hip R-Side", x: 165, y: 74, w: 64, h: 128, guideColor: "#fb7185" },
  { id: "torso_front", group: "torso", shirtLabel: "Torso Front", pantsLabel: "Waist Front", x: 231, y: 74, w: 128, h: 128, guideColor: "#e11d48" },
  { id: "torso_left", group: "torso", shirtLabel: "Torso L-Side", pantsLabel: "Hip L-Side", x: 361, y: 74, w: 64, h: 128, guideColor: "#fb7185" },
  { id: "torso_back", group: "torso", shirtLabel: "Torso Back", pantsLabel: "Waist Back", x: 427, y: 74, w: 128, h: 128, guideColor: "#be123c" },
  { id: "torso_bottom", group: "torso", shirtLabel: "Torso Bottom", pantsLabel: "Waist Bottom", x: 231, y: 204, w: 128, h: 64, guideColor: "#9f1239" },

  // Avatar's Right Arm / Right Leg (sits on LEFT side of flat sheet)
  { id: "right_limb_top", group: "rightLimb", shirtLabel: "R-Arm Top", pantsLabel: "R-Leg Top", x: 217, y: 289, w: 64, h: 64, guideColor: "#38bdf8" },
  { id: "right_limb_left", group: "rightLimb", shirtLabel: "R-Arm Left", pantsLabel: "R-Leg Left", x: 19, y: 355, w: 64, h: 128, guideColor: "#0284c7" },
  { id: "right_limb_back", group: "rightLimb", shirtLabel: "R-Arm Back", pantsLabel: "R-Leg Back", x: 85, y: 355, w: 64, h: 128, guideColor: "#0369a1" },
  { id: "right_limb_right", group: "rightLimb", shirtLabel: "R-Arm Right", pantsLabel: "R-Leg Right", x: 151, y: 355, w: 64, h: 128, guideColor: "#0ea5e9" },
  { id: "right_limb_front", group: "rightLimb", shirtLabel: "R-Arm Front", pantsLabel: "R-Leg Front", x: 217, y: 355, w: 64, h: 128, guideColor: "#38bdf8" },
  { id: "right_limb_bottom", group: "rightLimb", shirtLabel: "R-Hand", pantsLabel: "R-Foot", x: 217, y: 485, w: 64, h: 64, guideColor: "#7dd3fc" },

  // Avatar's Left Arm / Left Leg (sits on RIGHT side of flat sheet)
  { id: "left_limb_top", group: "leftLimb", shirtLabel: "L-Arm Top", pantsLabel: "L-Leg Top", x: 308, y: 289, w: 64, h: 64, guideColor: "#34d399" },
  { id: "left_limb_front", group: "leftLimb", shirtLabel: "L-Arm Front", pantsLabel: "L-Leg Front", x: 308, y: 355, w: 64, h: 128, guideColor: "#10b981" },
  { id: "left_limb_left", group: "leftLimb", shirtLabel: "L-Arm Left", pantsLabel: "L-Leg Left", x: 374, y: 355, w: 64, h: 128, guideColor: "#059669" },
  { id: "left_limb_back", group: "leftLimb", shirtLabel: "L-Arm Back", pantsLabel: "L-Leg Back", x: 440, y: 355, w: 64, h: 128, guideColor: "#047857" },
  { id: "left_limb_right", group: "leftLimb", shirtLabel: "L-Arm Right", pantsLabel: "L-Leg Right", x: 506, y: 355, w: 64, h: 128, guideColor: "#10b981" },
  { id: "left_limb_bottom", group: "leftLimb", shirtLabel: "L-Hand", pantsLabel: "L-Foot", x: 308, y: 485, w: 64, h: 64, guideColor: "#6ee7b7" },
];

export function isInsideUvIsland(x: number, y: number): boolean {
  for (const r of ROBLOX_UV_RECTS) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
      return true;
    }
  }
  return false;
}

export function findUvRectAt(x: number, y: number): UvRect | null {
  for (const r of ROBLOX_UV_RECTS) {
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
      return r;
    }
  }
  return null;
}

/**
 * Forces every pixel outside the 18 official Roblox UV rectangles to 100% transparent
 * (RGBA 0,0,0,0) while preserving painted clothing pixels inside valid islands.
 */
export function clipToUvIslands(
  data: Uint8ClampedArray,
  width = ROBLOX_WIDTH,
  height = ROBLOX_HEIGHT
): Uint8ClampedArray {
  if (width !== ROBLOX_WIDTH || height !== ROBLOX_HEIGHT) {
    throw new Error(`Expected ${ROBLOX_WIDTH}x${ROBLOX_HEIGHT} Roblox UV buffer`);
  }
  const out = new Uint8ClampedArray(data);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (!isInsideUvIsland(x, y)) {
        const o = (row + x) * 4;
        out[o] = 0;
        out[o + 1] = 0;
        out[o + 2] = 0;
        out[o + 3] = 0;
      }
    }
  }
  return out;
}

export interface RobloxValidationReport {
  exactSizeOk: boolean;
  deadSpaceDirtyPixels: number;
  coveredFaces: number;
  totalFaces: number;
  frontCovered: boolean;
  backCovered: boolean;
  semiTransparentPixels: number;
  readyToUpload: boolean;
}

export function validateRobloxBuffer(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RobloxValidationReport {
  const exactSizeOk = width === ROBLOX_WIDTH && height === ROBLOX_HEIGHT;
  let deadSpaceDirtyPixels = 0;
  let semiTransparentPixels = 0;

  if (!exactSizeOk || data.length !== width * height * 4) {
    return {
      exactSizeOk: false,
      deadSpaceDirtyPixels: 0,
      coveredFaces: 0,
      totalFaces: ROBLOX_UV_RECTS.length,
      frontCovered: false,
      backCovered: false,
      semiTransparentPixels: 0,
      readyToUpload: false,
    };
  }

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const a = data[(row + x) * 4 + 3];
      if (a > 0 && !isInsideUvIsland(x, y)) {
        deadSpaceDirtyPixels++;
      } else if (a > 0 && a < 250) {
        semiTransparentPixels++;
      }
    }
  }

  let coveredFaces = 0;
  let frontCovered = false;
  let backCovered = false;

  for (const r of ROBLOX_UV_RECTS) {
    let opaque = 0;
    const area = r.w * r.h;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (data[(y * width + x) * 4 + 3] > 20) opaque++;
      }
    }
    if (opaque > area * 0.15) {
      coveredFaces++;
      if (r.id === "torso_front") frontCovered = true;
      if (r.id === "torso_back") backCovered = true;
    }
  }

  return {
    exactSizeOk,
    deadSpaceDirtyPixels,
    coveredFaces,
    totalFaces: ROBLOX_UV_RECTS.length,
    frontCovered,
    backCovered,
    semiTransparentPixels,
    readyToUpload: exactSizeOk && deadSpaceDirtyPixels === 0 && frontCovered && backCovered,
  };
}
