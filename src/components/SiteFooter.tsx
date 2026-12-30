import Link from "next/link";
import { TOOL_ROUTES, TRUST_ROUTES } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[#1e222d] bg-[#090a0d]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <span className="h-2 w-2 rounded-full bg-[#e11d48]" />
              inpainter.vercel.app
            </div>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#8d96a8]">
              Six purpose-built browser canvas workspaces that process photos, animated
              GIFs, stream emotes, banners, and Roblox UV textures directly inside your
              tab with zero server uploads.
            </p>
          </div>

          <div className="md:col-span-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#cfd6e4]">
              Studio Tools
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-y-2 gap-x-4 sm:grid-cols-2">
              {TOOL_ROUTES.map((tool) => (
                <li key={tool.href}>
                  <Link
                    href={tool.href}
                    className="group flex items-center gap-2 text-xs text-[#98a2b3] transition-colors hover:text-white"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: tool.accent }}
                    />
                    <span>{tool.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-5">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#cfd6e4]">
                Site Info
              </h2>
              <ul className="mt-3 space-y-2">
                {TRUST_ROUTES.map((route) => (
                  <li key={route.href}>
                    <Link
                      href={route.href}
                      className="text-xs text-[#98a2b3] transition-colors hover:text-white"
                    >
                      {route.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#cfd6e4]">
                More Free Creator Tools
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#8d96a8]">
                <a
                  href="https://kikpin.me"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#cbd5e1] underline decoration-[#475569] underline-offset-2 transition-colors hover:text-white"
                >
                  KikPin — Pinterest Media &amp; Creator Tools
                </a>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-[#191d27] pt-5 text-[11px] text-[#737c8f] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Inpainter Studio. Client-side HTML5 Canvas tools.</p>
          <p>Not affiliated with Kick, Twitch, Discord, or Roblox Corporation.</p>
        </div>
      </div>
    </footer>
  );
}
