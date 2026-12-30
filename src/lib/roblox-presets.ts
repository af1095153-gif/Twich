import {
  ROBLOX_HEIGHT,
  ROBLOX_UV_RECTS,
  ROBLOX_WIDTH,
  clipToUvIslands,
  type RobloxGarment,
} from "./roblox-uv";

export type OutfitPresetId = "hoodie" | "varsity" | "jersey" | "camo" | "flannel" | "blank";
export type FillTarget = "all" | "torso" | "limbs";
export type PatternStyle = "solid" | "stripes" | "camo" | "gradient" | "checkers";
export type SleevePreset = "long" | "short" | "tank";
export type CollarPreset = "none" | "crew" | "vneck";

function clipCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);
  const clipped = clipToUvIslands(img.data, ROBLOX_WIDTH, ROBLOX_HEIGHT);
  ctx.putImageData(
    new ImageData(new Uint8ClampedArray(clipped), ROBLOX_WIDTH, ROBLOX_HEIGHT),
    0,
    0
  );
}

function fillRectPattern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  baseColor: string,
  accentColor: string,
  pattern: PatternStyle
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (pattern === "solid") {
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);
  } else if (pattern === "gradient") {
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  } else if (pattern === "stripes") {
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = accentColor;
    for (let py = y; py < y + h; py += 20) {
      ctx.fillRect(x, py, w, 8);
    }
  } else if (pattern === "checkers") {
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = accentColor;
    const cell = 16;
    for (let py = 0; py < h; py += cell) {
      for (let px = 0; px < w; px += cell) {
        if (((px / cell) + (py / cell)) % 2 === 0) {
          ctx.fillRect(x + px, y + py, cell, cell);
        }
      }
    }
  } else if (pattern === "camo") {
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);
    const blobs = [
      { ox: 0.2, oy: 0.25, rx: 0.28, ry: 0.14, c: accentColor },
      { ox: 0.72, oy: 0.62, rx: 0.3, ry: 0.18, c: accentColor },
      { ox: 0.45, oy: 0.8, rx: 0.24, ry: 0.12, c: "#1e293b" },
      { ox: 0.8, oy: 0.15, rx: 0.2, ry: 0.13, c: "#0f172a" },
    ];
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.ellipse(x + w * b.ox, y + h * b.oy, w * b.rx, h * b.ry, 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function applyPartFill(
  canvas: HTMLCanvasElement,
  target: FillTarget,
  baseColor: string,
  accentColor: string,
  pattern: PatternStyle
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const r of ROBLOX_UV_RECTS) {
    if (target === "torso" && r.group !== "torso") continue;
    if (target === "limbs" && r.group === "torso") continue;
    fillRectPattern(ctx, r.x, r.y, r.w, r.h, baseColor, accentColor, pattern);
  }
  clipCanvas(canvas);
}

export function applySleeveCutout(canvas: HTMLCanvasElement, preset: SleevePreset) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const r of ROBLOX_UV_RECTS) {
    if (r.group === "torso") continue;
    const isTop = r.id.endsWith("top");
    const isBottom = r.id.endsWith("bottom");
    if (preset === "tank") {
      ctx.clearRect(r.x, r.y, r.w, r.h);
    } else if (preset === "short") {
      if (isBottom) {
        ctx.clearRect(r.x, r.y, r.w, r.h);
      } else if (!isTop) {
        ctx.clearRect(r.x, r.y + Math.round(r.h * 0.48), r.w, r.h);
      }
    }
  }
  clipCanvas(canvas);
}

export function applyCollarCutout(canvas: HTMLCanvasElement, collar: CollarPreset) {
  if (collar === "none") return;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const front = ROBLOX_UV_RECTS.find((r) => r.id === "torso_front")!;
  const top = ROBLOX_UV_RECTS.find((r) => r.id === "torso_top")!;

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = "#000000";

  if (collar === "crew") {
    ctx.beginPath();
    ctx.ellipse(front.x + front.w / 2, front.y, 28, 18, 0, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(top.x + top.w / 2, top.y + top.h, 28, 18, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  } else if (collar === "vneck") {
    ctx.beginPath();
    ctx.moveTo(front.x + front.w / 2 - 26, front.y);
    ctx.lineTo(front.x + front.w / 2 + 26, front.y);
    ctx.lineTo(front.x + front.w / 2, front.y + 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(top.x + top.w / 2, top.y + top.h, 26, 16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  clipCanvas(canvas);
}

export function renderOutfitPreset(
  canvas: HTMLCanvasElement,
  preset: OutfitPresetId,
  garment: RobloxGarment
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.clearRect(0, 0, ROBLOX_WIDTH, ROBLOX_HEIGHT);

  if (preset === "blank") return;

  if (preset === "hoodie") {
    const base = garment === "shirt" ? "#1e293b" : "#111827";
    const accent = garment === "shirt" ? "#e11d48" : "#38bdf8";
    applyPartFill(canvas, "all", base, "#0f172a", "solid");
    for (const r of ROBLOX_UV_RECTS) {
      if (garment === "shirt") {
        if (r.id === "torso_front") {
          ctx.fillStyle = accent;
          ctx.fillRect(r.x, r.y + 44, r.w, 14);
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(r.x + 22, r.y + 84, 84, 34);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(r.x + 48, r.y + 6, 4, 32);
          ctx.fillRect(r.x + 76, r.y + 6, 4, 32);
        } else if (r.id === "torso_back") {
          ctx.fillStyle = accent;
          ctx.fillRect(r.x + 24, r.y + 24, 80, 12);
          ctx.fillRect(r.x + 44, r.y + 48, 40, 40);
        } else if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
          ctx.fillStyle = accent;
          ctx.fillRect(r.x, r.y + 44, r.w, 12);
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(r.x, r.y + r.h - 14, r.w, 14);
        } else if (r.id.endsWith("bottom") && r.group !== "torso") {
          ctx.clearRect(r.x, r.y, r.w, r.h);
        }
      } else {
        if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
          ctx.fillStyle = accent;
          ctx.fillRect(r.x + 6, r.y + 46, r.w - 12, 26);
          ctx.fillStyle = "#f8fafc";
          ctx.fillRect(r.x, r.y + r.h - 18, r.w, 18);
        }
      }
    }
  } else if (preset === "varsity") {
    applyPartFill(canvas, "torso", "#7f1d1d", "#991b1b", "solid");
    applyPartFill(canvas, "limbs", "#f1f5f9", "#e2e8f0", "solid");
    for (const r of ROBLOX_UV_RECTS) {
      if (r.id === "torso_front") {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(r.x + 60, r.y, 8, r.h);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(r.x + 24, r.y + 26, 26, 26);
        ctx.fillStyle = "#18181b";
        ctx.fillRect(r.x, r.y + r.h - 14, r.w, 14);
      } else if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
        ctx.fillStyle = "#7f1d1d";
        ctx.fillRect(r.x, r.y + r.h - 18, r.w, 18);
        ctx.fillStyle = "#fbbf24";
        ctx.fillRect(r.x, r.y + r.h - 12, r.w, 4);
      } else if (r.id.endsWith("bottom") && r.group !== "torso") {
        ctx.clearRect(r.x, r.y, r.w, r.h);
      }
    }
  } else if (preset === "jersey") {
    applyPartFill(canvas, "all", "#1d4ed8", "#1e3a8a", "gradient");
    for (const r of ROBLOX_UV_RECTS) {
      if (r.id === "torso_front" || r.id === "torso_back") {
        ctx.fillStyle = "#facc15";
        ctx.fillRect(r.x, r.y + 18, r.w, 8);
        ctx.fillRect(r.x, r.y + r.h - 18, r.w, 8);
      } else if (r.group !== "torso" && !r.id.endsWith("top") && !r.id.endsWith("bottom")) {
        ctx.fillStyle = "#f8fafc";
        ctx.fillRect(r.x, r.y + 28, r.w, 10);
      }
    }
    if (garment === "shirt") {
      applySleeveCutout(canvas, "short");
      applyCollarCutout(canvas, "vneck");
    }
  } else if (preset === "camo") {
    applyPartFill(canvas, "all", "#3f4f32", "#5c6e46", "camo");
    for (const r of ROBLOX_UV_RECTS) {
      if (r.id.endsWith("bottom") && r.group !== "torso") {
        ctx.clearRect(r.x, r.y, r.w, r.h);
      }
    }
  } else if (preset === "flannel") {
    applyPartFill(canvas, "all", "#991b1b", "#18181b", "checkers");
    for (const r of ROBLOX_UV_RECTS) {
      if (r.id === "torso_front") {
        ctx.fillStyle = "#09090b";
        ctx.fillRect(r.x + 58, r.y, 12, r.h);
        ctx.fillStyle = "#e2e8f0";
        for (let py = r.y + 16; py < r.y + r.h; py += 26) {
          ctx.beginPath();
          ctx.arc(r.x + 64, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (r.id.endsWith("bottom") && r.group !== "torso") {
        ctx.clearRect(r.x, r.y, r.w, r.h);
      }
    }
  }

  clipCanvas(canvas);
}

/**
 * Generates a subtle procedural fabric-fold & ambient-shadow shading overlay
 * clipped strictly to the 18 UV islands (composited via multiply).
 */
export function buildShadingOverlayCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = ROBLOX_WIDTH;
  c.height = ROBLOX_HEIGHT;
  const ctx = c.getContext("2d")!;

  for (const r of ROBLOX_UV_RECTS) {
    // Soft vertical drape shadow (top lit, hem slightly darker)
    const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(0.55, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.28)");
    ctx.fillStyle = grad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Subtle edge seam shading
    const edgeGrad = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
    edgeGrad.addColorStop(0, "rgba(0,0,0,0.2)");
    edgeGrad.addColorStop(0.14, "rgba(0,0,0,0)");
    edgeGrad.addColorStop(0.86, "rgba(0,0,0,0)");
    edgeGrad.addColorStop(1, "rgba(0,0,0,0.2)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    // Diagonal crease highlights on main torso & long sleeve panels
    if (r.h === 128) {
      ctx.strokeStyle = "rgba(0,0,0,0.16)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + r.h * 0.65);
      ctx.quadraticCurveTo(r.x + r.w * 0.5, r.y + r.h * 0.72, r.x + r.w - 8, r.y + r.h * 0.58);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.09)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r.x + 12, r.y + r.h * 0.28);
      ctx.quadraticCurveTo(r.x + r.w * 0.45, r.y + r.h * 0.36, r.x + r.w - 14, r.y + r.h * 0.22);
      ctx.stroke();
    }
  }

  return c;
}
