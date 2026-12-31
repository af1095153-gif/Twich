"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { TOOL_ROUTES } from "@/lib/site-config";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#222633] bg-[#0c0d10]">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[40px] shrink-0 items-center gap-2.5 text-sm font-semibold tracking-tight text-white transition-opacity hover:opacity-90"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#2d3343] bg-[#14171f]">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M5 19L10.5 13.5M10.5 13.5L16.5 7.5C17.6 6.4 19.4 6.4 20.5 7.5C21.6 8.6 21.6 10.4 20.5 11.5L14.5 17.5M10.5 13.5L14.5 17.5"
                stroke="#f3f5f8"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M3.5 20.5L7.5 16.5L10.5 19.5L5.5 22C4.2 22.6 2.9 21.3 3.5 20.5Z" fill="#e11d48" />
            </svg>
          </span>
          <span>
            inpainter<span className="font-normal text-[#808aa0]">.studio</span>
          </span>
        </Link>

        <nav aria-label="Switch Tool" className="hidden items-center gap-1 lg:flex">
          {TOOL_ROUTES.map((tool) => {
            const active = pathname === tool.href;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className={`group flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#1a1e28] text-white border border-[#2e3446]"
                    : "text-[#9ca5b8] hover:bg-[#14171f] hover:text-white border border-transparent"
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: tool.accent,
                    opacity: active ? 1 : 0.65,
                  }}
                />
                {tool.shortLabel}
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <span className="rounded border border-[#262b38] bg-[#13151b] px-2 py-1 font-mono text-[11px] text-[#98a2b3]">
            LOCAL · 0 UPLOAD
          </span>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle tool menu"
          className="flex h-11 w-11 items-center justify-center rounded-md border border-[#262b38] bg-[#14171f] text-[#d0d5dd] lg:hidden"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <nav
          aria-label="Mobile Tool Navigation"
          className="border-t border-[#222633] bg-[#0f1116] px-4 py-3 lg:hidden"
        >
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {TOOL_ROUTES.map((tool) => {
              const active = pathname === tool.href;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  onClick={() => setOpen(false)}
                  className={`flex min-h-[44px] items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors ${
                    active
                      ? "border-[#343b4f] bg-[#1a1e28] text-white"
                      : "border-transparent text-[#a8b0c0] hover:bg-[#161922] hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: tool.accent }}
                    />
                    {tool.label}
                  </span>
                  <span className="font-mono text-[11px] text-[#7c8699]">
                    {tool.badge}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
