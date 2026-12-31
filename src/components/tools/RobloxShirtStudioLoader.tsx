"use client";

import dynamic from "next/dynamic";
import { Shirt } from "lucide-react";

function RobloxLoadingShell() {
  return (
    <section
      aria-label="Loading Roblox Shirt Template Editor"
      className="rounded-xl border border-[#3a222b] bg-[#110f12] overflow-hidden"
    >
      <div className="flex min-h-[56px] items-center justify-between border-b border-[#2e1e25] bg-[#181317] px-4 py-2.5">
        <div className="flex gap-2">
          <span className="inline-flex h-11 w-36 items-center justify-center rounded-md border border-[#f43f5e]/50 bg-[#f43f5e]/15 text-xs font-medium text-[#ffe4e6]">
            Load Sample Outfit
          </span>
          <span className="inline-flex h-11 w-36 items-center justify-center rounded-md border border-[#42323a] bg-[#221b20] text-xs font-medium text-[#e2d4da]">
            Add Logo / Decal
          </span>
        </div>
      </div>
      <div className="flex min-h-[420px] items-center justify-center checker-bg p-6">
        <div className="max-w-sm rounded-xl border border-dashed border-[#4d303c] bg-[#140e12] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#4d2633] bg-[#28131b] text-[#fb7185]">
            <Shirt className="h-5 w-5" />
          </div>
          <p className="mt-4 text-sm font-medium text-white">Loading 585×559 UV Studio…</p>
          <p className="mt-1.5 text-xs text-[#b4a3ab]">
            3D R6 preview loads separately on demand so mobile stays fast.
          </p>
        </div>
      </div>
    </section>
  );
}

const LazyRobloxShirtStudio = dynamic(
  () => import("./RobloxShirtStudio").then((mod) => mod.RobloxShirtStudio),
  { ssr: false, loading: () => <RobloxLoadingShell /> }
);

export function RobloxShirtStudioLoader() {
  return <LazyRobloxShirtStudio />;
}
