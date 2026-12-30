import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";

export const metadata = buildPageMetadata({
  title: "Privacy Policy — 100% Browser-Local Image Processing",
  description:
    "Inpainter processes images, GIFs, and templates exclusively inside your browser RAM. Zero file uploads, zero image retention, zero tracking cookies.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-[#8d96a8]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link> /{" "}
        <span className="text-white">Privacy Policy</span>
      </nav>
      <h1 className="text-3xl font-semibold tracking-tight text-white">
        Privacy Policy
      </h1>
      <p className="mt-2 font-mono text-xs text-[#8d96a8]">Last updated: December 29, 2026</p>
      <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#b2bac9]">
        <section>
          <h2 className="text-lg font-semibold text-white">Zero File Uploads &amp; Zero Retention</h2>
          <p className="mt-2">
            Every file you select, drop, paste, or edit across Inpainter Studio—including photos
            for object erasure, Kick and Twitch emotes, Discord banners, GIFs, and Roblox
            templates—is decoded and exported locally inside your browser tab via HTML5 Canvas,
            Web Workers, and WebGL. This application contains no upload endpoints and never
            transmits, stores, or logs your artwork on any remote server.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Temporary Browser Memory</h2>
          <p className="mt-2">
            Object URLs created for downloads and live previews exist solely in volatile browser
            RAM and are revoked automatically when replaced or when you close or reload the tab.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Cookies &amp; Hosting Logs</h2>
          <p className="mt-2">
            We do not set advertising cookies, require user accounts, or sell visitor data. Standard
            infrastructure web requests (such as fetching static HTML, CSS, and JavaScript chunks
            from the CDN host) are governed by the hosting platform&apos;s standard security logs.
          </p>
        </section>
      </div>
    </div>
  );
}
