import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import { TOOL_ROUTES } from "@/lib/site-config";

export const metadata = buildPageMetadata({
  title: "About Inpainter — Zero-Upload Creator Canvas Studio",
  description:
    "Why Inpainter runs image inpainting, GIF compression, emote resizing, and 3D Roblox UV preview locally inside your browser at zero server cost.",
  path: "/about",
});

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-[#8d96a8]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link> /{" "}
        <span className="text-white">About</span>
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight text-white">
        About Inpainter Studio
      </h1>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#b2bac9]">
        <p>
          Inpainter Studio started around a straightforward engineering rule: everyday graphics
          chores should never force you to upload personal photos or wait in a slow server queue.
          Modern browsers already ship fast JavaScript engines, HTML5 Canvas buffers, Web Workers,
          and WebGL hardware acceleration right on your laptop or phone.
        </p>
        <p>
          By keeping every pixel operation local in tab memory, our six workspaces operate with
          zero cloud storage, zero sign-up walls, zero watermarks, and zero per-image API costs.
          Heavy libraries—such as Three.js for the 3D Roblox R6 avatar viewer, Pica for Lanczos3
          Twitch resampling, JSZip for emote bundles, and GIF encoders—are lazy-loaded strictly on
          the specific page that needs them so every route stays lightweight on mobile networks.
        </p>
        <h2 className="pt-2 text-lg font-semibold text-white">Included Browser Workspaces</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          {TOOL_ROUTES.map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="text-white underline underline-offset-2 hover:text-[#fda4af]">
                {t.label}
              </Link>{" "}
              — {t.description}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
