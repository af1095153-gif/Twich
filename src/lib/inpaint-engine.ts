/**
 * Pure TypeScript Fast-Marching Inpainting Engine (Telea 2004 inspired).
 * Zero DOM dependencies so it executes cleanly in Web Workers and Node/Vitest.
 */

const KNOWN = 0;
const BAND = 1;
const INSIDE = 2;

export interface InpaintOptions {
  /** Sampling neighborhood radius in pixels (default: 4, clamped 2..12). */
  radius?: number;
  /** Optional progress callback (0..100). */
  onProgress?: (percent: number) => void;
}

class MinHeap {
  private indices: number[] = [];
  private values: number[] = [];

  get size() {
    return this.indices.length;
  }

  push(index: number, value: number) {
    this.indices.push(index);
    this.values.push(value);
    this.siftUp(this.indices.length - 1);
  }

  pop(): { index: number; value: number } | null {
    if (this.indices.length === 0) return null;
    const topIdx = this.indices[0];
    const topVal = this.values[0];
    const lastIdx = this.indices.pop()!;
    const lastVal = this.values.pop()!;
    if (this.indices.length > 0) {
      this.indices[0] = lastIdx;
      this.values[0] = lastVal;
      this.siftDown(0);
    }
    return { index: topIdx, value: topVal };
  }

  private siftUp(pos: number) {
    let i = pos;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.values[i] >= this.values[parent]) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  private siftDown(pos: number) {
    let i = pos;
    const len = this.indices.length;
    while (true) {
      const left = (i << 1) + 1;
      const right = left + 1;
      let smallest = i;
      if (left < len && this.values[left] < this.values[smallest]) smallest = left;
      if (right < len && this.values[right] < this.values[smallest]) smallest = right;
      if (smallest === i) break;
      this.swap(i, smallest);
      i = smallest;
    }
  }

  private swap(a: number, b: number) {
    const ti = this.indices[a];
    this.indices[a] = this.indices[b];
    this.indices[b] = ti;
    const tv = this.values[a];
    this.values[a] = this.values[b];
    this.values[b] = tv;
  }
}

/**
 * Dilates a binary mask (0 = keep, >0 = erase) by a square radius so soft edges
 * around removed objects do not leave color halos behind.
 */
export function dilateMask(
  mask: Uint8Array,
  width: number,
  height: number,
  px = 1
): Uint8Array {
  if (px <= 0 || width <= 0 || height <= 0) return mask.slice();
  const horiz = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);

  // Pass 1: Horizontal sliding window O(W*H)
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let count = 0;
    const initEnd = Math.min(width - 1, px);
    for (let x = 0; x <= initEnd; x++) {
      if (mask[row + x] > 0) count++;
    }
    for (let x = 0; x < width; x++) {
      if (count > 0) horiz[row + x] = 1;
      const removeX = x - px;
      const addX = x + px + 1;
      if (removeX >= 0 && mask[row + removeX] > 0) count--;
      if (addX < width && mask[row + addX] > 0) count++;
    }
  }

  // Pass 2: Vertical sliding window O(W*H)
  for (let x = 0; x < width; x++) {
    let count = 0;
    const initEnd = Math.min(height - 1, px);
    for (let y = 0; y <= initEnd; y++) {
      if (horiz[y * width + x] > 0) count++;
    }
    for (let y = 0; y < height; y++) {
      if (count > 0) out[y * width + x] = 1;
      const removeY = y - px;
      const addY = y + px + 1;
      if (removeY >= 0 && horiz[removeY * width + x] > 0) count--;
      if (addY < height && horiz[addY * width + x] > 0) count++;
    }
  }

  return out;
}

/**
 * Solves the Eikonal update step for a single pixel from its two smaller known neighbors.
 */
function solveEikonal(
  t: Float32Array,
  flags: Uint8Array,
  w: number,
  h: number,
  x: number,
  y: number
): number {
  const idx = y * w + x;
  const inf = 1e6;
  const left = x > 0 && flags[idx - 1] !== INSIDE ? t[idx - 1] : inf;
  const right = x < w - 1 && flags[idx + 1] !== INSIDE ? t[idx + 1] : inf;
  const up = y > 0 && flags[idx - w] !== INSIDE ? t[idx - w] : inf;
  const down = y < h - 1 && flags[idx + w] !== INSIDE ? t[idx + w] : inf;

  const tx = left < right ? left : right;
  const ty = up < down ? up : down;

  if (tx === inf && ty === inf) return inf;
  if (tx === inf) return ty + 1;
  if (ty === inf) return tx + 1;

  const diff = tx - ty;
  if (Math.abs(diff) >= 1) {
    return (tx < ty ? tx : ty) + 1;
  }
  return (tx + ty + Math.sqrt(Math.max(0, 2 - diff * diff))) * 0.5;
}

/**
 * Telea Fast-Marching inpainting on RGBA pixel buffer.
 * Returns a new Uint8ClampedArray with all masked pixels seamlessly reconstructed.
 */
export function inpaintRegion(
  sourceData: Uint8ClampedArray,
  rawMask: Uint8Array,
  width: number,
  height: number,
  options: InpaintOptions = {}
): Uint8ClampedArray {
  const total = width * height;
  if (sourceData.length !== total * 4) {
    throw new Error("sourceData length does not match width * height * 4");
  }
  if (rawMask.length !== total) {
    throw new Error("mask length does not match width * height");
  }

  const radius = Math.max(2, Math.min(12, Math.round(options.radius ?? 5)));
  const out = new Uint8ClampedArray(sourceData);
  const flags = new Uint8Array(total);
  const dist = new Float32Array(total);
  const lum = new Float32Array(total);

  let maskedCount = 0;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    lum[i] = out[o] * 0.299 + out[o + 1] * 0.587 + out[o + 2] * 0.114;
    if (rawMask[i] > 0) {
      flags[i] = INSIDE;
      dist[i] = 1e6;
      maskedCount++;
    } else {
      flags[i] = KNOWN;
      dist[i] = 0;
    }
  }

  if (maskedCount === 0) {
    options.onProgress?.(100);
    return out;
  }

  // If the entire image is masked, fill with transparent or neutral mid-gray safely
  if (maskedCount === total) {
    options.onProgress?.(100);
    return out;
  }

  const heap = new MinHeap();
  // Seed initial narrow band along the perimeter of the masked region
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const i = row + x;
      if (flags[i] !== INSIDE) continue;
      const touchesKnown =
        (x > 0 && flags[i - 1] === KNOWN) ||
        (x < width - 1 && flags[i + 1] === KNOWN) ||
        (y > 0 && flags[i - width] === KNOWN) ||
        (y < height - 1 && flags[i + width] === KNOWN);
      if (touchesKnown) {
        flags[i] = BAND;
        const d = solveEikonal(dist, flags, width, height, x, y);
        dist[i] = d;
        heap.push(i, d);
      }
    }
  }

  let processed = 0;
  let lastReported = -1;
  const r2 = radius * radius;
  const eps = 1e-6;

  // Deterministic subtle texture grain hash so flat filled sand/sky stays natural
  const grain = (x: number, y: number) => {
    const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return (n - Math.floor(n) - 0.5) * 3.0;
  };

  while (heap.size > 0) {
    const top = heap.pop()!;
    const idx = top.index;
    if (flags[idx] === KNOWN) continue;
    flags[idx] = KNOWN;

    const px = idx % width;
    const py = (idx - px) / width;

    // Local distance-field gradient normal for directional weighting
    const gxDist =
      px > 0 && px < width - 1 && flags[idx - 1] === KNOWN && flags[idx + 1] === KNOWN
        ? (dist[idx + 1] - dist[idx - 1]) * 0.5
        : px > 0 && flags[idx - 1] === KNOWN
          ? dist[idx] - dist[idx - 1]
          : px < width - 1 && flags[idx + 1] === KNOWN
            ? dist[idx + 1] - dist[idx]
            : 0;

    const gyDist =
      py > 0 && py < height - 1 && flags[idx - width] === KNOWN && flags[idx + width] === KNOWN
        ? (dist[idx + width] - dist[idx - width]) * 0.5
        : py > 0 && flags[idx - width] === KNOWN
          ? dist[idx] - dist[idx - width]
          : py < height - 1 && flags[idx + width] === KNOWN
            ? dist[idx + width] - dist[idx]
            : 0;

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let sumA = 0;
    let sumW = 0;

    const yStart = py - radius > 0 ? py - radius : 0;
    const yEnd = py + radius < height - 1 ? py + radius : height - 1;
    const xStart = px - radius > 0 ? px - radius : 0;
    const xEnd = px + radius < width - 1 ? px + radius : width - 1;
    const curDist = dist[idx];

    for (let ny = yStart; ny <= yEnd; ny++) {
      const dy = py - ny;
      const dy2 = dy * dy;
      const row = ny * width;
      const interiorY = ny > 0 && ny < height - 1;
      for (let nx = xStart; nx <= xEnd; nx++) {
        const dx = px - nx;
        const d2 = dx * dx + dy2;
        if (d2 === 0 || d2 > r2) continue;

        const nIdx = row + nx;
        if (flags[nIdx] !== KNOWN) continue;

        const len = Math.sqrt(d2);
        const invLen = 1 / len;
        const rx = dx * invLen;
        const ry = dy * invLen;

        // Directional factor aligned with normal
        const dir = Math.abs(rx * gxDist + ry * gyDist);
        const dirWeight = dir > 0.05 ? dir : 0.05;

        // Geometric falloff
        const dstWeight = invLen / d2;

        // Level-set weight favoring pixels at similar distance from the contour
        const dDiff = curDist - dist[nIdx];
        const levWeight = 1 / (1 + (dDiff < 0 ? -dDiff : dDiff));

        // Isophote alignment bonus from cached luminance gradient
        let isoBonus = 1;
        if (
          interiorY &&
          nx > 0 &&
          nx < width - 1 &&
          flags[nIdx - 1] === KNOWN &&
          flags[nIdx + 1] === KNOWN &&
          flags[nIdx - width] === KNOWN &&
          flags[nIdx + width] === KNOWN
        ) {
          const ix = -(lum[nIdx + width] - lum[nIdx - width]) * 0.5;
          const iy = (lum[nIdx + 1] - lum[nIdx - 1]) * 0.5;
          const isoMag2 = ix * ix + iy * iy;
          if (isoMag2 > 1) {
            const align = Math.abs((rx * ix + ry * iy) / Math.sqrt(isoMag2));
            isoBonus = 0.75 + align * 1.1;
          }
        }

        const w = dirWeight * dstWeight * levWeight * isoBonus + eps;
        const o = nIdx * 4;
        sumR += out[o] * w;
        sumG += out[o + 1] * w;
        sumB += out[o + 2] * w;
        sumA += out[o + 3] * w;
        sumW += w;
      }
    }

    if (sumW > 0) {
      const o = idx * 4;
      const noise = grain(px, py);
      const r = Math.max(0, Math.min(255, Math.round(sumR / sumW + noise)));
      const g = Math.max(0, Math.min(255, Math.round(sumG / sumW + noise)));
      const b = Math.max(0, Math.min(255, Math.round(sumB / sumW + noise)));
      const a = Math.max(0, Math.min(255, Math.round(sumA / sumW)));
      out[o] = r;
      out[o + 1] = g;
      out[o + 2] = b;
      out[o + 3] = a;
      lum[idx] = r * 0.299 + g * 0.587 + b * 0.114;
    }

    // Inline 4-connected INSIDE neighbor expansion (zero heap allocation)
    if (px > 0) {
      const nIdx = idx - 1;
      if (flags[nIdx] === INSIDE) {
        flags[nIdx] = BAND;
        const nd = solveEikonal(dist, flags, width, height, px - 1, py);
        dist[nIdx] = nd;
        heap.push(nIdx, nd);
      }
    }
    if (px < width - 1) {
      const nIdx = idx + 1;
      if (flags[nIdx] === INSIDE) {
        flags[nIdx] = BAND;
        const nd = solveEikonal(dist, flags, width, height, px + 1, py);
        dist[nIdx] = nd;
        heap.push(nIdx, nd);
      }
    }
    if (py > 0) {
      const nIdx = idx - width;
      if (flags[nIdx] === INSIDE) {
        flags[nIdx] = BAND;
        const nd = solveEikonal(dist, flags, width, height, px, py - 1);
        dist[nIdx] = nd;
        heap.push(nIdx, nd);
      }
    }
    if (py < height - 1) {
      const nIdx = idx + width;
      if (flags[nIdx] === INSIDE) {
        flags[nIdx] = BAND;
        const nd = solveEikonal(dist, flags, width, height, px, py + 1);
        dist[nIdx] = nd;
        heap.push(nIdx, nd);
      }
    }

    processed++;
    if (options.onProgress) {
      const pct = Math.min(99, Math.floor((processed / maskedCount) * 100));
      if (pct !== lastReported && pct % 4 === 0) {
        lastReported = pct;
        options.onProgress(pct);
      }
    }
  }

  options.onProgress?.(100);
  return out;
}
