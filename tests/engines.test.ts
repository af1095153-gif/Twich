import { describe, expect, it } from "vitest";
import { dilateMask, inpaintRegion } from "@/lib/inpaint-engine";
import {
  computeLegibilityScore,
  detectWhiteFringe,
  evaluateByteBudget,
  findAlphaBoundingBox,
  formatBytes,
} from "@/lib/image-metrics";
import {
  ROBLOX_HEIGHT,
  ROBLOX_UV_RECTS,
  ROBLOX_WIDTH,
  clipToUvIslands,
  isInsideUvIsland,
  validateRobloxBuffer,
} from "@/lib/roblox-uv";

describe("Inpainting Fast-Marching Engine", () => {
  it("reconstructs a masked spot seamlessly from uniform background", () => {
    const w = 24;
    const h = 24;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const mask = new Uint8Array(w * h);

    // Fill background with crisp sky blue (40, 140, 220, 255)
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 40;
      rgba[i * 4 + 1] = 140;
      rgba[i * 4 + 2] = 220;
      rgba[i * 4 + 3] = 255;
    }

    // Place a bright red object in the center and mask it
    for (let y = 9; y <= 14; y++) {
      for (let x = 9; x <= 14; x++) {
        const idx = y * w + x;
        rgba[idx * 4] = 250;
        rgba[idx * 4 + 1] = 20;
        rgba[idx * 4 + 2] = 20;
        mask[idx] = 1;
      }
    }

    const out = inpaintRegion(rgba, mask, w, h, { radius: 4 });
    // Center pixel must now closely match surrounding blue instead of red
    const center = (12 * w + 12) * 4;
    expect(out[center]).toBeLessThan(70);
    expect(out[center + 1]).toBeGreaterThan(120);
    expect(out[center + 2]).toBeGreaterThan(195);
    expect(out[center + 3]).toBe(255);
  });

  it("dilates mask outward by exact pixel radius", () => {
    const mask = new Uint8Array(25);
    mask[12] = 1; // center of 5x5
    const d1 = dilateMask(mask, 5, 5, 1);
    const sum = d1.reduce((acc, v) => acc + v, 0);
    expect(sum).toBe(9);
  });

  it("throws when buffer dimensions mismatch", () => {
    expect(() =>
      inpaintRegion(new Uint8ClampedArray(12), new Uint8Array(4), 2, 2)
    ).toThrow(/does not match/);
  });
});

describe("Platform Spec & Image Metrics", () => {
  it("finds tight alpha bounding box for Kick auto-trim", () => {
    const w = 10;
    const h = 10;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 3; y <= 6; y++) {
      for (let x = 2; x <= 7; x++) {
        rgba[(y * w + x) * 4 + 3] = 255;
      }
    }
    const bbox = findAlphaBoundingBox(rgba, w, h);
    expect(bbox.x).toBe(2);
    expect(bbox.y).toBe(3);
    expect(bbox.width).toBe(6);
    expect(bbox.height).toBe(4);
    expect(bbox.trimmedPixels).toBe(100 - 24);
  });

  it("detects white anti-aliased fringe halos for Twitch checker", () => {
    const w = 20;
    const h = 20;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let y = 5; y <= 14; y++) {
      for (let x = 5; x <= 14; x++) {
        const i = (y * w + x) * 4;
        const isEdge = x === 5 || x === 14 || y === 5 || y === 14;
        rgba[i] = isEdge ? 250 : 30;
        rgba[i + 1] = isEdge ? 250 : 180;
        rgba[i + 2] = isEdge ? 250 : 60;
        rgba[i + 3] = 255;
      }
    }
    const report = detectWhiteFringe(rgba, w, h);
    expect(report.hasWhiteFringe).toBe(true);
    expect(report.fringePercent).toBeGreaterThan(80);
  });

  it("flags low-contrast blobs at 28px-32px chat scale", () => {
    const w = 16;
    const h = 16;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 90;
      rgba[i * 4 + 1] = 92;
      rgba[i * 4 + 2] = 95;
      rgba[i * 4 + 3] = 255;
    }
    const leg = computeLegibilityScore(rgba, w, h);
    expect(leg.isLikelyBlurry).toBe(true);
    expect(leg.warning).toContain("Low contrast");
  });

  it("enforces exact Kick 1MB, Discord 256KB emoji, and 512KB sticker budgets", () => {
    const discordUnder = evaluateByteBudget(240 * 1024, 256 * 1024);
    expect(discordUnder.withinLimit).toBe(true);
    expect(discordUnder.overageBytes).toBe(0);

    const discordOver = evaluateByteBudget(260 * 1024, 256 * 1024);
    expect(discordOver.withinLimit).toBe(false);
    expect(discordOver.overageBytes).toBe(4 * 1024);

    const kickOk = evaluateByteBudget(950 * 1024, 1024 * 1024);
    expect(kickOk.withinLimit).toBe(true);

    const stickerOk = evaluateByteBudget(490 * 1024, 512 * 1024);
    expect(stickerOk.withinLimit).toBe(true);

    expect(formatBytes(256 * 1024)).toBe("256 KB");
    expect(formatBytes(1024 * 1024)).toBe("1.00 MB");
  });
});

describe("Roblox 585×559 UV Mask & Validator", () => {
  it("contains all 18 official Classic Clothing rectangular faces within 585x559 bounds", () => {
    expect(ROBLOX_UV_RECTS.length).toBe(18);
    for (const r of ROBLOX_UV_RECTS) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w).toBeLessThanOrEqual(ROBLOX_WIDTH);
      expect(r.y + r.h).toBeLessThanOrEqual(ROBLOX_HEIGHT);
    }
  });

  it("clips every dead-space pixel to alpha=0 while preserving UV island paint", () => {
    const buf = new Uint8ClampedArray(ROBLOX_WIDTH * ROBLOX_HEIGHT * 4);
    // Flood entire sheet opaque red
    for (let i = 0; i < ROBLOX_WIDTH * ROBLOX_HEIGHT; i++) {
      buf[i * 4] = 220;
      buf[i * 4 + 3] = 255;
    }

    const clipped = clipToUvIslands(buf);
    // Corner (0,0) is dead space -> MUST be transparent
    expect(clipped[3]).toBe(0);
    // Center of Torso Front (231+64, 74+64) MUST stay opaque red
    expect(isInsideUvIsland(295, 138)).toBe(true);
    const torsoIdx = (138 * ROBLOX_WIDTH + 295) * 4;
    expect(clipped[torsoIdx]).toBe(220);
    expect(clipped[torsoIdx + 3]).toBe(255);

    const validation = validateRobloxBuffer(clipped, ROBLOX_WIDTH, ROBLOX_HEIGHT);
    expect(validation.exactSizeOk).toBe(true);
    expect(validation.deadSpaceDirtyPixels).toBe(0);
    expect(validation.coveredFaces).toBe(18);
    expect(validation.readyToUpload).toBe(true);
  });

  it("rejects mismatched template dimensions", () => {
    const wrong = new Uint8ClampedArray(586 * 559 * 4);
    const rep = validateRobloxBuffer(wrong, 586, 559);
    expect(rep.exactSizeOk).toBe(false);
    expect(rep.readyToUpload).toBe(false);
  });
});
