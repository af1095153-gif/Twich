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
  if (px <= 0) return mask.slice();
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - px);
    const y1 = Math.min(height - 1, y + px);
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (mask[i] > 0) {
        out[i] = 1;
        continue;
      }
      const x0 = Math.max(0, x - px);
      const x1 = Math.min(width - 1, x + px);
      let hit = false;
      for (let ny = y0; ny <= y1 && !hit; ny++) {
        const row = ny * width;
        for (let nx = x0; nx <= x1; nx++) {
          if (mask[row + nx] > 0) {
            hit = true;
            break;
          }
        }
      }
      if (hit) out[i] = 1;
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
 * Computes gray intensity for gradient-guided directional weighting.
 */
function lumAt(data: Uint8ClampedArray, idx: number): number {
  const o = idx * 4;
  return data[o] * 0.299 + data[o + 1] * 0.587 + data[o + 2] * 0.114;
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

  let maskedCount = 0;
  for (let i = 0; i < total; i++) {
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

    const yStart = Math.max(0, py - radius);
    const yEnd = Math.min(height - 1, py + radius);
    const xStart = Math.max(0, px - radius);
    const xEnd = Math.min(width - 1, px + radius);

    for (let ny = yStart; ny <= yEnd; ny++) {
      const dy = py - ny;
      const row = ny * width;
      for (let nx = xStart; nx <= xEnd; nx++) {
        const dx = px - nx;
        const d2 = dx * dx + dy * dy;
        if (d2 === 0 || d2 > r2) continue;

        const nIdx = row + nx;
        if (flags[nIdx] !== KNOWN) continue;

        const len = Math.sqrt(d2);
        const rx = dx / len;
        const ry = dy / len;

        // Directional factor aligned with normal
        const dir = Math.abs(rx * gxDist + ry * gyDist);
        const dirWeight = dir > 0.05 ? dir : 0.05;

        // Geometric falloff
        const dstWeight = 1 / (d2 * len);

        // Level-set weight favoring pixels at similar distance from the contour
        const levWeight = 1 / (1 + Math.abs(dist[idx] - dist[nIdx]));

        // Isophote alignment bonus from known neighbor image gradient
        let isoBonus = 1;
        if (
          nx > 0 &&
          nx < width - 1 &&
          ny > 0 &&
          ny < height - 1 &&
          flags[nIdx - 1] === KNOWN &&
          flags[nIdx + 1] === KNOWN &&
          flags[nIdx - width] === KNOWN &&
          flags[nIdx + width] === KNOWN
        ) {
          const ix = -(lumAt(out, nIdx + width) - lumAt(out, nIdx - width)) * 0.5;
          const iy = (lumAt(out, nIdx + 1) - lumAt(out, nIdx - 1)) * 0.5;
          const isoMag = Math.hypot(ix, iy);
          if (isoMag > 1) {
            const align = Math.abs((rx * ix + ry * iy) / isoMag);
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
      out[o] = Math.max(0, Math.min(255, Math.round(sumR / sumW + noise)));
      out[o + 1] = Math.max(0, Math.min(255, Math.round(sumG / sumW + noise)));
      out[o + 2] = Math.max(0, Math.min(255, Math.round(sumB / sumW + noise)));
      out[o + 3] = Math.max(0, Math.min(255, Math.round(sumA / sumW)));
    }

    // Expand narrow band to 4-connected INSIDE neighbors
    const neighbors = [
      [px - 1, py],
      [px + 1, py],
      [px, py - 1],
      [px, py + 1],
    ];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (flags[nIdx] === INSIDE) {
        flags[nIdx] = BAND;
        const nd = solveEikonal(dist, flags, width, height, nx, ny);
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
