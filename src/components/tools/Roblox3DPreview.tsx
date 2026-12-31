"use client";

import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { RobloxGarment } from "@/lib/roblox-uv";
import { ROBLOX_HEIGHT, ROBLOX_WIDTH } from "@/lib/roblox-uv";

export interface Roblox3DHandle {
  /** Requests a throttled CanvasTexture upload (~12fps during drags) and one on-demand render frame. */
  markTextureDirty: (immediate?: boolean) => void;
}

interface Props {
  textureCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  garment: RobloxGarment;
  skinColor: string;
  refHandle: React.RefObject<Roblox3DHandle | null>;
}

const SKIN_TONES = [
  { hex: "#e8c49a", name: "Warm" },
  { hex: "#f5d6b8", name: "Light" },
  { hex: "#c68e5e", name: "Tan" },
  { hex: "#7c4f31", name: "Deep" },
  { hex: "#d1d5db", name: "Dummy" },
];

const TEX_UPLOAD_INTERVAL_MS = 85; // ~12fps ceiling while dragging

/**
 * On-demand 3D Blocky R6 Roblox Mannequin using lazy-imported Three.js (`frameloop="demand"`).
 * Stops rendering completely when idle, hidden, or scrolled offscreen so low-end CPUs/GPUs stay cool.
 */
export function Roblox3DPreview({
  textureCanvasRef,
  garment,
  skinColor: propSkin,
  refHandle,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textureRef = useRef<import("three").CanvasTexture | null>(null);
  const texDirtyRef = useRef(true);
  const texImmediateRef = useRef(false);
  const lastTexUploadRef = useRef(0);
  const garmentRef = useRef<RobloxGarment>(garment);
  const autoRotateRef = useRef(false);
  const cameraResetRef = useRef(false);
  const visibleRef = useRef(true);
  const invalidateRef = useRef<() => void>(() => {});
  const texTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skinMatsRef = useRef<import("three").MeshStandardMaterial[]>([]);
  const meshGroupsRef = useRef<{
    shirtMat: import("three").MeshStandardMaterial;
    pantsMat: import("three").MeshStandardMaterial;
  } | null>(null);

  const [autoRotate, setAutoRotate] = useState(false);
  const [localSkin, setLocalSkin] = useState(propSkin);

  useEffect(() => {
    setLocalSkin(propSkin);
  }, [propSkin]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    invalidateRef.current();
  }, [autoRotate]);

  useEffect(() => {
    skinMatsRef.current.forEach((m) => {
      m.color.set(localSkin);
      m.needsUpdate = true;
    });
    invalidateRef.current();
  }, [localSkin]);

  useImperativeHandle(refHandle, () => ({
    markTextureDirty(immediate = false) {
      texDirtyRef.current = true;
      if (immediate) {
        texImmediateRef.current = true;
        if (texTimerRef.current) {
          clearTimeout(texTimerRef.current);
          texTimerRef.current = null;
        }
        invalidateRef.current();
        return;
      }
      const elapsed = performance.now() - lastTexUploadRef.current;
      if (elapsed >= TEX_UPLOAD_INTERVAL_MS) {
        invalidateRef.current();
      } else if (!texTimerRef.current) {
        texTimerRef.current = setTimeout(() => {
          texTimerRef.current = null;
          invalidateRef.current();
        }, TEX_UPLOAD_INTERVAL_MS - elapsed);
      }
    },
  }));

  useEffect(() => {
    garmentRef.current = garment;
    const mg = meshGroupsRef.current;
    if (!mg) return;
    const tex = textureRef.current;
    if (garment === "shirt") {
      mg.shirtMat.map = tex;
      mg.shirtMat.color.set("#ffffff");
      mg.pantsMat.map = null;
      mg.pantsMat.color.set("#232938");
    } else {
      mg.pantsMat.map = tex;
      mg.pantsMat.color.set("#ffffff");
      mg.shirtMat.map = null;
      mg.shirtMat.color.set("#363e52");
    }
    mg.shirtMat.needsUpdate = true;
    mg.pantsMat.needsUpdate = true;
    texDirtyRef.current = true;
    texImmediateRef.current = true;
    invalidateRef.current();
  }, [garment]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let cleanupListeners: (() => void) | null = null;
    let io: IntersectionObserver | null = null;

    async function initThree() {
      const THREE = await import("three");
      if (disposed || !container) return;

      const width = container.clientWidth || 320;
      const height = container.clientHeight || 340;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0e1017");

      const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
      camera.position.set(0, 1.15, 7.8);

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
      } catch {
        container.innerHTML =
          '<div class="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">3D WebGL preview unavailable on this device — 2D 585×559 PNG export still works.</div>';
        return;
      }

      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const key = new THREE.DirectionalLight(0xffffff, 1.2);
      key.position.set(4, 6, 5);
      scene.add(key);
      const fill = new THREE.DirectionalLight(0x94a3b8, 0.55);
      fill.position.set(-4, 2, 3);
      scene.add(fill);
      const rim = new THREE.DirectionalLight(0xf43f5e, 0.4);
      rim.position.set(-3, 2, -5);
      scene.add(rim);

      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(2.15, 2.25, 0.08, 32),
        new THREE.MeshStandardMaterial({ color: "#191c26", roughness: 0.78 })
      );
      floor.position.y = -2.04;
      scene.add(floor);

      const makeBoxWithUv = (
        bw: number,
        bh: number,
        bd: number,
        faces: {
          px: [number, number, number, number];
          nx: [number, number, number, number];
          py: [number, number, number, number];
          ny: [number, number, number, number];
          pz: [number, number, number, number];
          nz: [number, number, number, number];
        },
        mat: import("three").Material
      ) => {
        const geo = new THREE.BoxGeometry(bw, bh, bd);
        const uvAttr = geo.attributes.uv as import("three").BufferAttribute;
        const order = [faces.px, faces.nx, faces.py, faces.ny, faces.pz, faces.nz];
        order.forEach(([x, y, w, h], faceIdx) => {
          const u0 = x / ROBLOX_WIDTH;
          const u1 = (x + w) / ROBLOX_WIDTH;
          const v1 = 1 - y / ROBLOX_HEIGHT;
          const v0 = 1 - (y + h) / ROBLOX_HEIGHT;
          const base = faceIdx * 4;
          uvAttr.setXY(base + 0, u0, v1);
          uvAttr.setXY(base + 1, u1, v1);
          uvAttr.setXY(base + 2, u0, v0);
          uvAttr.setXY(base + 3, u1, v0);
        });
        uvAttr.needsUpdate = true;
        return new THREE.Mesh(geo, mat);
      };

      const texCanvas = textureCanvasRef.current ?? document.createElement("canvas");
      const canvasTex = new THREE.CanvasTexture(texCanvas);
      canvasTex.colorSpace = THREE.SRGBColorSpace;
      canvasTex.magFilter = THREE.LinearFilter;
      canvasTex.minFilter = THREE.LinearMipmapLinearFilter;
      canvasTex.generateMipmaps = true;
      textureRef.current = canvasTex;

      const skinMat = new THREE.MeshStandardMaterial({ color: localSkin, roughness: 0.72 });
      skinMatsRef.current = [skinMat];

      const shirtMat = new THREE.MeshStandardMaterial({
        map: garmentRef.current === "shirt" ? canvasTex : null,
        color: garmentRef.current === "shirt" ? "#ffffff" : "#363e52",
        transparent: true,
        alphaTest: 0.02,
        roughness: 0.85,
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        map: garmentRef.current === "pants" ? canvasTex : null,
        color: garmentRef.current === "pants" ? "#ffffff" : "#232938",
        transparent: true,
        alphaTest: 0.02,
        roughness: 0.88,
      });

      meshGroupsRef.current = { shirtMat, pantsMat };

      const avatar = new THREE.Group();
      scene.add(avatar);

      // Head + face decal
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.16, 1.16), skinMat);
      head.position.set(0, 2.58, 0);
      avatar.add(head);

      const faceCanvas = document.createElement("canvas");
      faceCanvas.width = 128;
      faceCanvas.height = 128;
      const fCtx = faceCanvas.getContext("2d")!;
      fCtx.clearRect(0, 0, 128, 128);
      fCtx.fillStyle = "#18181b";
      fCtx.beginPath();
      fCtx.arc(42, 48, 8, 0, Math.PI * 2);
      fCtx.arc(86, 48, 8, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.lineWidth = 6;
      fCtx.strokeStyle = "#18181b";
      fCtx.lineCap = "round";
      fCtx.beginPath();
      fCtx.arc(64, 60, 22, 0.18 * Math.PI, 0.82 * Math.PI);
      fCtx.stroke();
      const faceMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(faceCanvas), transparent: true })
      );
      faceMesh.position.set(0, 2.58, 0.586);
      avatar.add(faceMesh);

      // Torso
      const torsoSkin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.98, 0.98), skinMat);
      torsoSkin.position.set(0, 1.0, 0);
      avatar.add(torsoSkin);
      const torso = makeBoxWithUv(
        2.02,
        2.02,
        1.02,
        {
          px: [361, 74, 64, 128],
          nx: [165, 74, 64, 128],
          py: [231, 8, 128, 64],
          ny: [231, 204, 128, 64],
          pz: [231, 74, 128, 128],
          nz: [427, 74, 128, 128],
        },
        shirtMat
      );
      torso.position.set(0, 1.0, 0);
      avatar.add(torso);

      // Right Arm (-X)
      const rArmSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      rArmSkin.position.set(-1.51, 1.0, 0);
      avatar.add(rArmSkin);
      const rArm = makeBoxWithUv(
        1.02,
        2.02,
        1.02,
        {
          px: [151, 355, 64, 128],
          nx: [19, 355, 64, 128],
          py: [217, 289, 64, 64],
          ny: [217, 485, 64, 64],
          pz: [217, 355, 64, 128],
          nz: [85, 355, 64, 128],
        },
        shirtMat
      );
      rArm.position.set(-1.51, 1.0, 0);
      avatar.add(rArm);

      // Left Arm (+X)
      const lArmSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      lArmSkin.position.set(1.51, 1.0, 0);
      avatar.add(lArmSkin);
      const lArm = makeBoxWithUv(
        1.02,
        2.02,
        1.02,
        {
          px: [506, 355, 64, 128],
          nx: [374, 355, 64, 128],
          py: [308, 289, 64, 64],
          ny: [308, 485, 64, 64],
          pz: [308, 355, 64, 128],
          nz: [440, 355, 64, 128],
        },
        shirtMat
      );
      lArm.position.set(1.51, 1.0, 0);
      avatar.add(lArm);

      // Right Leg (-X)
      const rLegSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      rLegSkin.position.set(-0.5, -1.0, 0);
      avatar.add(rLegSkin);
      const rLeg = makeBoxWithUv(
        1.02,
        2.02,
        1.02,
        {
          px: [151, 355, 64, 128],
          nx: [19, 355, 64, 128],
          py: [217, 289, 64, 64],
          ny: [217, 485, 64, 64],
          pz: [217, 355, 64, 128],
          nz: [85, 355, 64, 128],
        },
        pantsMat
      );
      rLeg.position.set(-0.5, -1.0, 0);
      avatar.add(rLeg);

      // Left Leg (+X)
      const lLegSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      lLegSkin.position.set(0.5, -1.0, 0);
      avatar.add(lLegSkin);
      const lLeg = makeBoxWithUv(
        1.02,
        2.02,
        1.02,
        {
          px: [506, 355, 64, 128],
          nx: [374, 355, 64, 128],
          py: [308, 289, 64, 64],
          ny: [308, 485, 64, 64],
          pz: [308, 355, 64, 128],
          nz: [440, 355, 64, 128],
        },
        pantsMat
      );
      lLeg.position.set(0.5, -1.0, 0);
      avatar.add(lLeg);

      let targetRotY = -0.35;
      let targetRotX = 0.08;
      let rotY = targetRotY;
      let rotX = targetRotX;
      let dragging = false;
      let prevX = 0;
      let prevY = 0;

      // On-demand render scheduler ("frameloop=demand"): idles at 0% GPU/CPU when settled
      const scheduleRender = () => {
        if (disposed || rafId !== 0 || document.hidden || !visibleRef.current) return;
        rafId = requestAnimationFrame(renderFrame);
      };

      const renderFrame = (now: number) => {
        rafId = 0;
        if (disposed || document.hidden || !visibleRef.current) return;

        if (
          texDirtyRef.current &&
          textureRef.current &&
          (texImmediateRef.current || now - lastTexUploadRef.current >= TEX_UPLOAD_INTERVAL_MS)
        ) {
          texDirtyRef.current = false;
          texImmediateRef.current = false;
          lastTexUploadRef.current = now;
          textureRef.current.needsUpdate = true;
        }

        if (cameraResetRef.current) {
          targetRotY = -0.35;
          targetRotX = 0.08;
          cameraResetRef.current = false;
        } else if (!dragging && autoRotateRef.current) {
          targetRotY += 0.006;
        }

        rotY += (targetRotY - rotY) * 0.22;
        rotX += (targetRotX - rotX) * 0.22;
        avatar.rotation.y = rotY;
        avatar.rotation.x = rotX;
        renderer?.render(scene, camera);

        const stillSettling =
          Math.abs(targetRotY - rotY) > 0.001 || Math.abs(targetRotX - rotX) > 0.001;
        if (dragging || autoRotateRef.current || stillSettling || texDirtyRef.current) {
          if (!texDirtyRef.current || texImmediateRef.current || now - lastTexUploadRef.current >= TEX_UPLOAD_INTERVAL_MS || dragging || autoRotateRef.current || stillSettling) {
            scheduleRender();
          }
        }
      };

      invalidateRef.current = scheduleRender;

      const onDown = (e: PointerEvent) => {
        dragging = true;
        prevX = e.clientX;
        prevY = e.clientY;
        renderer?.domElement.setPointerCapture(e.pointerId);
        scheduleRender();
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        targetRotY += (e.clientX - prevX) * 0.014;
        targetRotX = Math.max(-0.5, Math.min(0.6, targetRotX + (e.clientY - prevY) * 0.009));
        prevX = e.clientX;
        prevY = e.clientY;
        scheduleRender();
      };
      const onUp = () => {
        dragging = false;
        scheduleRender();
      };

      renderer.domElement.style.cursor = "grab";
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointermove", onMove);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointercancel", onUp);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 320;
        const h = container.clientHeight || 340;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        scheduleRender();
      };
      window.addEventListener("resize", onResize);

      const onVisibility = () => {
        if (!document.hidden && visibleRef.current) scheduleRender();
      };
      document.addEventListener("visibilitychange", onVisibility);

      if (typeof IntersectionObserver !== "undefined") {
        io = new IntersectionObserver(
          (entries) => {
            visibleRef.current = entries.some((entry) => entry.isIntersecting);
            if (visibleRef.current) scheduleRender();
          },
          { threshold: 0.05 }
        );
        io.observe(container);
      }

      cleanupListeners = () => {
        window.removeEventListener("resize", onResize);
        document.removeEventListener("visibilitychange", onVisibility);
        io?.disconnect();
        renderer?.domElement.removeEventListener("pointerdown", onDown);
        renderer?.domElement.removeEventListener("pointermove", onMove);
        renderer?.domElement.removeEventListener("pointerup", onUp);
        renderer?.domElement.removeEventListener("pointercancel", onUp);
      };

      // Initial render frame
      scheduleRender();
    }

    void initThree();

    return () => {
      disposed = true;
      invalidateRef.current = () => {};
      if (texTimerRef.current) clearTimeout(texTimerRef.current);
      cancelAnimationFrame(rafId);
      cleanupListeners?.();
      textureRef.current?.dispose();
      renderer?.dispose();
    };
  }, [textureCanvasRef]);

  return (
    <div className="space-y-2.5">
      <div
        ref={containerRef}
        id="roblox-3d-viewport"
        className="h-[340px] w-full rounded-lg border border-[#2c222a] bg-[#0e1017] overflow-hidden touch-none select-none"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            id="roblox-autorotate-btn"
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded border px-3 text-[11px] font-medium ${
              autoRotate
                ? "border-[#f43f5e] bg-[#f43f5e]/18 text-white"
                : "border-[#382931] bg-[#1e171c] text-[#c0aeb5] hover:text-white"
            }`}
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            Auto-Rotate
          </button>
          <button
            id="roblox-resetcam-btn"
            type="button"
            onClick={() => {
              cameraResetRef.current = true;
              invalidateRef.current();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded border border-[#382931] bg-[#1e171c] px-3 text-[11px] text-[#cbd5e1] hover:bg-[#2a2027]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset View
          </button>
        </div>
        <div className="flex items-center gap-1.5" title="Avatar skin tone (shows under transparent cutouts)">
          {SKIN_TONES.map((s) => (
            <button
              key={s.hex}
              type="button"
              aria-label={`Skin ${s.name}`}
              onClick={() => setLocalSkin(s.hex)}
              style={{ backgroundColor: s.hex }}
              className={`h-6 w-6 rounded-full border ${
                localSkin === s.hex ? "border-white scale-110" : "border-black/40"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
