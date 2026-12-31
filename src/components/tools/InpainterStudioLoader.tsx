"use client";

import dynamic from "next/dynamic";
import { Brush } from "lucide-react";

function InpainterLoadingShell() {
  return (
    <section
      aria-label="Loading Image Inpainting Workspace"
      className="rounded-xl border border-[#262a37] bg-[#111319] overflow-hidden"
    >
      <div className="flex min-h-[56px] items-center justify-between border-b border-[#222633] bg-[#151821] px-4 py-2.5">
        <div className="flex gap-2">
          <span className="inline-flex h-11 w-32 items-center justify-center rounded-md border border-[#343a4c] bg-[#1c202c] text-xs font-medium text-[#98a2b3]">
            Upload Photo
          </span>
          <span className="inline-flex h-11 w-36 items-center justify-center rounded-md border border-[#4c1d2a] bg-[#2a121a] text-xs font-medium text-[#fda4af]">
            Load Sample Image
          </span>
        </div>
      </div>
      <div className="flex min-h-[380px] sm:min-h-[480px] items-center justify-center checker-bg p-6">
        <div className="max-w-sm rounded-xl border border-dashed border-[#3b4254] bg-[#101218] p-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg border border-[#3d202a] bg-[#231219] text-[#fb7185]">
            <Brush className="h-5 w-5" />
          </div>
          <p className="mt-4 text-sm font-medium text-white">Preparing local canvas studio…</p>
          <p className="mt-1.5 text-xs text-[#98a2b3]">
            100% browser-local Web Worker engine — zero server uploads.
          </p>
        </div>
      </div>
    </section>
  );
}

const LazyInpainterStudio = dynamic(
  () => import("./InpainterStudio").then((mod) => mod.InpainterStudio),
  { ssr: false, loading: () => <InpainterLoadingShell /> }
);

export function InpainterStudioLoader() {
  return <LazyInpainterStudio />;
}
