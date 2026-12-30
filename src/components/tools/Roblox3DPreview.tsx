"use client";

import React, { useEffect, useRef } from "react";
import type { RobloxGarment } from "@/lib/roblox-uv";
import { ROBLOX_HEIGHT, ROBLOX_WIDTH } from "@/lib/roblox-uv";

interface Props {
  textureCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  version: number;
  garment: RobloxGarment;
}

/**
 * Interactive 3D Blocky R6 Roblox Mannequin using lazy-imported Three.js.
 * Only ever mounted inside /roblox-shirt-template-editor so no other route bundles Three.js.
 */
export function Roblox3DPreview({ textureCanvasRef, version, garment }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textureRef = useRef<import("three").CanvasTexture | null>(null);
  const garmentRef = useRef<RobloxGarment>(garment);
  const meshGroupsRef = useRef<{
    shirtMaterials: import("three").MeshStandardMaterial[];
    pantsMaterials: import("three").MeshStandardMaterial[];
  } | null>(null);

  useEffect(() => {
    garmentRef.current = garment;
    const mg = meshGroupsRef.current;
    if (!mg) return;
    const tex = textureRef.current;
    if (garment === "shirt") {
      mg.shirtMaterials.forEach((m) => {
        m.map = tex;
        m.color.set("#ffffff");
        m.needsUpdate = true;
      });
      mg.pantsMaterials.forEach((m) => {
        m.map = null;
        m.color.set("#27303f");
        m.needsUpdate = true;
      });
    } else {
      mg.pantsMaterials.forEach((m) => {
        m.map = tex;
        m.color.set("#ffffff");
        m.needsUpdate = true;
      });
      mg.shirtMaterials.forEach((m) => {
        m.map = null;
        m.color.set("#384152");
        m.needsUpdate = true;
      });
    }
  }, [garment]);

  useEffect(() => {
    if (textureRef.current) {
      textureRef.current.needsUpdate = true;
    }
  }, [version]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let cleanupListeners: (() => void) | null = null;

    async function initThree() {
      const THREE = await import("three");
      if (disposed || !container) return;

      const width = container.clientWidth || 300;
      const height = container.clientHeight || 360;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color("#0e1017");

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(0, 1.35, 7.6);

      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      } catch {
        // Software / headless WebGL fallback message
        container.innerHTML =
          '<div class="flex h-full items-center justify-center p-4 text-center text-xs text-slate-400">3D WebGL preview unavailable on this device — 2D UV export still works normally.</div>';
        return;
      }

      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      // Clean studio 3-point lighting
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const key = new THREE.DirectionalLight(0xffffff, 1.15);
      key.position.set(4, 6, 5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0xf43f5e, 0.45);
      rim.position.set(-4, 2, -5);
      scene.add(rim);

      // Subtle floor disc
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(2.1, 2.1, 0.06, 36),
        new THREE.MeshStandardMaterial({ color: "#191c26", roughness: 0.8 })
      );
      floor.position.y = -2.03;
      scene.add(floor);

      // Helper mapping exact Roblox pixel rectangles into Three.js BoxGeometry UV face order:
      // +X (right/viewer-left), -X (left/viewer-right), +Y (top), -Y (bottom), +Z (front), -Z (back)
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

      // Shared canvas texture from live 585x559 UV painter
      const texCanvas = textureCanvasRef.current ?? document.createElement("canvas");
      const canvasTex = new THREE.CanvasTexture(texCanvas);
      canvasTex.colorSpace = THREE.SRGBColorSpace;
      canvasTex.magFilter = THREE.NearestFilter;
      canvasTex.minFilter = THREE.LinearFilter;
      textureRef.current = canvasTex;

      const skinMat = new THREE.MeshStandardMaterial({ color: "#e8c49a", roughness: 0.75 });
      const shirtMat = new THREE.MeshStandardMaterial({
        map: garmentRef.current === "shirt" ? canvasTex : null,
        color: garmentRef.current === "shirt" ? "#ffffff" : "#384152",
        transparent: true,
        roughness: 0.85,
      });
      const pantsMat = new THREE.MeshStandardMaterial({
        map: garmentRef.current === "pants" ? canvasTex : null,
        color: garmentRef.current === "pants" ? "#ffffff" : "#27303f",
        transparent: true,
        roughness: 0.9,
      });

      meshGroupsRef.current = { shirtMaterials: [shirtMat], pantsMaterials: [pantsMat] };

      const avatar = new THREE.Group();
      scene.add(avatar);

      // Head (classic blocky R6 rounded placeholder using box + subtle bevel feel)
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.18, 1.18), skinMat);
      head.position.set(0, 2.59, 0);
      avatar.add(head);

      // Classic smile decal on head front
      const faceCanvas = document.createElement("canvas");
      faceCanvas.width = 128;
      faceCanvas.height = 128;
      const fCtx = faceCanvas.getContext("2d")!;
      fCtx.fillStyle = "#e8c49a";
      fCtx.fillRect(0, 0, 128, 128);
      fCtx.fillStyle = "#18181b";
      fCtx.beginPath();
      fCtx.arc(42, 48, 8, 0, Math.PI * 2);
      fCtx.arc(86, 48, 8, 0, Math.PI * 2);
      fCtx.fill();
      fCtx.lineWidth = 6;
      fCtx.strokeStyle = "#18181b";
      fCtx.lineCap = "round";
      fCtx.beginPath();
      fCtx.arc(64, 62, 24, 0.2 * Math.PI, 0.8 * Math.PI);
      fCtx.stroke();
      const faceMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(faceCanvas), transparent: true })
      );
      faceMesh.position.set(0, 2.59, 0.595);
      avatar.add(faceMesh);

      // Skin core beneath clothing so transparent short sleeves show skin!
      const torsoSkin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.98, 0.98), skinMat);
      torsoSkin.position.set(0, 1.0, 0);
      avatar.add(torsoSkin);

      const torso = makeBoxWithUv(
        2,
        2,
        1,
        {
          px: [361, 74, 64, 128], // Torso left side (avatar's left = +X)
          nx: [165, 74, 64, 128], // Torso right side (avatar's right = -X)
          py: [231, 8, 128, 64],
          ny: [231, 204, 128, 64],
          pz: [231, 74, 128, 128],
          nz: [427, 74, 128, 128],
        },
        shirtMat
      );
      torso.position.set(0, 1.0, 0);
      avatar.add(torso);

      // Avatar Right Arm (placed at -X viewer's left)
      const rArmSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      rArmSkin.position.set(-1.5, 1.0, 0);
      avatar.add(rArmSkin);
      const rArm = makeBoxWithUv(
        1,
        2,
        1,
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
      rArm.position.set(-1.5, 1.0, 0);
      avatar.add(rArm);

      // Avatar Left Arm (+X viewer's right)
      const lArmSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      lArmSkin.position.set(1.5, 1.0, 0);
      avatar.add(lArmSkin);
      const lArm = makeBoxWithUv(
        1,
        2,
        1,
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
      lArm.position.set(1.5, 1.0, 0);
      avatar.add(lArm);

      // Right Leg (-X)
      const rLegSkin = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.98, 0.98), skinMat);
      rLegSkin.position.set(-0.5, -1.0, 0);
      avatar.add(rLegSkin);
      const rLeg = makeBoxWithUv(
        1,
        2,
        1,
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
        1,
        2,
        1,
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

      // Interactive drag orbit
      let rotY = -0.35;
      let rotX = 0.08;
      let dragging = false;
      let prevX = 0;
      let prevY = 0;
      let autoSpin = true;

      const onDown = (e: PointerEvent) => {
        dragging = true;
        autoSpin = false;
        prevX = e.clientX;
        prevY = e.clientY;
        renderer?.domElement.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        if (!dragging) return;
        rotY += (e.clientX - prevX) * 0.012;
        rotX = Math.max(-0.45, Math.min(0.55, rotX + (e.clientY - prevY) * 0.008));
        prevX = e.clientX;
        prevY = e.clientY;
      };
      const onUp = () => {
        dragging = false;
      };

      renderer.domElement.style.cursor = "grab";
      renderer.domElement.style.touchAction = "none";
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointermove", onMove);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointercancel", onUp);

      const onResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 300;
        const h = container.clientHeight || 360;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);

      cleanupListeners = () => {
        window.removeEventListener("resize", onResize);
        renderer?.domElement.removeEventListener("pointerdown", onDown);
        renderer?.domElement.removeEventListener("pointermove", onMove);
        renderer?.domElement.removeEventListener("pointerup", onUp);
        renderer?.domElement.removeEventListener("pointercancel", onUp);
      };

      const tick = () => {
        if (disposed) return;
        if (autoSpin) rotY += 0.006;
        avatar.rotation.y = rotY;
        avatar.rotation.x = rotX;
        renderer?.render(scene, camera);
        rafId = requestAnimationFrame(tick);
      };
      tick();
    }

    void initThree();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cleanupListeners?.();
      textureRef.current?.dispose();
      renderer?.dispose();
    };
  }, [textureCanvasRef]);

  return (
    <div
      ref={containerRef}
      id="roblox-3d-viewport"
      className="h-[340px] w-full rounded-lg border border-[#2c222a] bg-[#0e1017] overflow-hidden"
    />
  );
}
