import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";

export const metadata = buildPageMetadata({
  title: "Terms of Use — Free Client-Side Media Utilities",
  description:
    "Terms governing free use of Inpainter Studio browser utilities for editing photos, streaming emotes, Discord banners, and Roblox clothing templates.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-[#8d96a8]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link> /{" "}
        <span className="text-white">Terms of Use</span>
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight text-white">
        Terms of Use
      </h1>
      <p className="mt-2 font-mono text-xs text-[#8d96a8]">Last updated: December 29, 2026</p>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#b2bac9]">
        <section>
          <h2 className="text-lg font-semibold text-white">Acceptable Use &amp; Ownership</h2>
          <p className="mt-2">
            You retain full ownership of any image, animation, badge, banner, or clothing template
            you process using Inpainter Studio. Only edit media you own or have explicit
            permission to modify. Do not use image-editing tools to strip copyright attribution
            from third-party works unlawfully or to violate Kick, Twitch, Discord, or Roblox
            community guidelines.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">No Platform Affiliation</h2>
          <p className="mt-2">
            Inpainter Studio is an independent utility collection and is not endorsed by,
            sponsored by, or affiliated with Kick, Twitch Interactive, Discord Inc., or Roblox
            Corporation. Platform dimension limits, file caps, and Robux upload fees can change at
            any time—always verify final submission prompts on each platform&apos;s official dashboard.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">As-Is Software Warranty</h2>
          <p className="mt-2">
            These browser tools are provided free of charge on an &ldquo;as is&rdquo; basis without
            warranties of uninterrupted uptime or fitness for a particular commercial purpose.
          </p>
        </section>
      </div>
    </div>
  );
}
