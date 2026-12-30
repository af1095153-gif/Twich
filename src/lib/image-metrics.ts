/**
 * Shared pure pixel-analysis and byte-budget helpers used by Kick, Twitch, and Discord studios.
 */

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  trimmedPixels: number;
}

export interface FringeReport {
  hasWhiteFringe: boolean;
  edgePixels: number;
  fringePixels: number;
  fringePercent: number;
}

export interface BudgetReport {
  bytes: number;
  maxBytes: number;
  ratio: number;
  withinLimit: boolean;
  remainingBytes: number;
  overageBytes: number;
}

export interface LegibilityReport {
  isLikelyBlurry: boolean;
  edgeDensity: number;
  contrastSpread: number;
  warning: string | null;
}

export function findAlphaBoundingBox(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 10
): BoundingBox {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const a = data[(row + x) * 4 + 3];
      if (a > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height, trimmedPixels: 0 };
  }

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  return {
    x: minX,
    y: minY,
    width: boxW,
    height: boxH,
    trimmedPixels: width * height - boxW * boxH,
  };
}

/**
 * Detects bright white/light-grey anti-aliased halos adjacent to transparent pixels,
 * which show up as jagged fringes in Twitch/Discord dark mode chat.
 */
export function detectWhiteFringe(
  data: Uint8ClampedArray,
  width: number,
  height: number
): FringeReport {
  let edgePixels = 0;
  let fringePixels = 0;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4;
      const a = data[i + 3];
      if (a < 24) continue;

      const touchesTransparent =
        data[((y - 1) * width + x) * 4 + 3] < 24 ||
        data[((y + 1) * width + x) * 4 + 3] < 24 ||
        data[(y * width + (x - 1)) * 4 + 3] < 24 ||
        data[(y * width + (x + 1)) * 4 + 3] < 24;

      if (!touchesTransparent) continue;
      edgePixels++;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);

      if ((lum > 205 && sat < 38) || (a < 210 && lum > 175 && sat < 50)) {
        fringePixels++;
      }
    }
  }

  const fringePercent = edgePixels > 0 ? Math.round((fringePixels / edgePixels) * 100) : 0;
  return {
    hasWhiteFringe: edgePixels >= 12 && fringePercent >= 18,
    edgePixels,
    fringePixels,
    fringePercent,
  };
}

/**
 * Estimates whether a downscaled 28px-32px emote still has legible silhouette & contrast.
 */
export function computeLegibilityScore(
  data: Uint8ClampedArray,
  width: number,
  height: number
): LegibilityReport {
  let minLum = 255;
  let maxLum = 0;
  let strongEdges = 0;
  let opaqueCount = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 60) continue;
      opaqueCount++;
      const lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      if (lum < minLum) minLum = lum;
      if (lum > maxLum) maxLum = lum;

      if (x + 1 < width) {
        const j = (y * width + (x + 1)) * 4;
        if (data[j + 3] >= 60) {
          const lumR = data[j] * 0.299 + data[j + 1] * 0.587 + data[j + 2] * 0.114;
          if (Math.abs(lum - lumR) > 35) strongEdges++;
        }
      }
    }
  }

  const contrastSpread = opaqueCount > 0 ? Math.round(maxLum - minLum) : 0;
  const edgeDensity = opaqueCount > 0 ? Number((strongEdges / opaqueCount).toFixed(3)) : 0;

  if (opaqueCount > 0 && contrastSpread < 65) {
    return {
      isLikelyBlurry: true,
      edgeDensity,
      contrastSpread,
      warning: "Low contrast at 28px chat scale — thicken outlines or brighten key highlights.",
    };
  }
  if (edgeDensity > 0.42) {
    return {
      isLikelyBlurry: true,
      edgeDensity,
      contrastSpread,
      warning: "Fine high-frequency detail detected — small text may blur in 28–32px chat.",
    };
  }
  return {
    isLikelyBlurry: false,
    edgeDensity,
    contrastSpread,
    warning: null,
  };
}

export function evaluateByteBudget(bytes: number, maxBytes: number): BudgetReport {
  const safeBytes = Math.max(0, Math.round(bytes));
  const safeMax = Math.max(1, Math.round(maxBytes));
  return {
    bytes: safeBytes,
    maxBytes: safeMax,
    ratio: safeBytes / safeMax,
    withinLimit: safeBytes <= safeMax,
    remainingBytes: Math.max(0, safeMax - safeBytes),
    overageBytes: Math.max(0, safeBytes - safeMax),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}
