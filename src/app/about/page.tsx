import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildAboutPageSchema,
  buildBreadcrumbSchema,
  buildPersonSchema,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { TOOL_ROUTES } from "@/lib/site-config";

const TITLE = "About Ahmad Faraz & Inpainter Studio – Zero-Upload Tools";
const DESCRIPTION =
  "Meet Ahmad Faraz, the indie web developer behind Inpainter Studio and KikPin—building fast, 100% browser-local canvas tools for gamers and creators.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/about",
});

const ARCHITECTURE_PILLARS = [
  {
    title: "100% In-Browser Processing",
    body: "Photos, GIF frames, emotes, and Roblox UV sheets decode inside local HTML5 Canvas buffers, Web Workers, and WebGL memory. Nothing is uploaded, queued, or logged on any remote server.",
  },
  {
    title: "Zero Accounts or Watermarks",
    body: "Every workspace opens ready to edit with no sign-up walls, credit counters, or export watermarks. Heavy dependencies load strictly on the specific route that needs them so pages stay fast on mobile.",
  },
  {
    title: "Platform-Accurate Presets",
    body: "Output rules mirror the exact requirements of Kick (500×500, ≤1 MB), Twitch (112/56/28 & 72/36/18), Discord (128px ≤256 KB & safe-zone banners), and Roblox (585×559 transparent UV PNG).",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <JsonLdScript
        data={buildAboutPageSchema({
          name: TITLE,
          description: DESCRIPTION,
          path: "/about",
        })}
      />
      <JsonLdScript data={buildPersonSchema()} />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "About", path: "/about" },
        ])}
      />

      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-2 text-xs text-[#8d96a8]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#f3f5f8]">About</span>
      </nav>

      {/* 1. Hero Section */}
      <header className="space-y-3 border-b border-[#222633] pb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          About Inpainter Studio &amp; Its Creator
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[#b2bac9] sm:text-base">
          Inpainter Studio was built to give gamers, streamers, Roblox designers, and everyday
          creators fast, 100% browser-local canvas tools without watermarks, sign-ups, or server
          uploads. Everyday media prep should run instantly on your own device—not behind a
          metered cloud queue.
        </p>
      </header>

      {/* 2. Meet the Creator ("About Me" Card) */}
      <section aria-labelledby="creator-heading" className="mt-8">
        <h2 id="creator-heading" className="text-lg font-semibold text-white">
          Meet the Creator
        </h2>
        <div className="mt-4 flex flex-col gap-5 rounded-xl border border-[#262a37] bg-[#111319] p-6 sm:flex-row sm:items-start">
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#3a222b] bg-[#1d1318] font-mono text-xl font-bold tracking-tight text-[#fda4af]"
          >
            AF
          </div>
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <p className="text-base font-semibold text-white">Ahmad Faraz</p>
              <p className="text-xs font-medium text-[#98a2b3]">
                Independent Web Developer &amp; Technical SEO Builder
              </p>
            </div>
            <p className="text-sm leading-relaxed text-[#b2bac9]">
              I build lightweight Next.js applications, HTML5 Canvas and WebGL utilities, and
              privacy-first web tools focused on speed, clean technical SEO, and practical creator
              workflows. Every studio on this site is engineered to stay responsive at 60fps on
              both desktop monitors and mid-range phones.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              <a
                href="https://www.linkedin.com/in/ahmadfaraz-ai"
                target="_blank"
                rel="me noopener"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#343a4c] bg-[#1a1e28] px-3 py-1.5 font-medium text-white transition-colors hover:border-[#4b556b] hover:bg-[#232938]"
              >
                Connect on LinkedIn
              </a>
              <span className="font-mono text-[11px] text-[#7c8699]">
                Focus: Next.js · HTML5 Canvas · Technical SEO
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 3. My Other Creator Projects (Primary Editorial Backlink Section) */}
      <section aria-labelledby="projects-heading" className="mt-10">
        <h2 id="projects-heading" className="text-lg font-semibold text-white">
          My Other Creator Projects
        </h2>
        <div className="mt-4 rounded-xl border border-[#262a37] bg-[#111319] p-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-base font-semibold text-white">KikPin</h3>
              <p className="font-mono text-xs text-[#8d96a8]">kikpin.me · Sister Project</p>
            </div>
            <a
              href="https://kikpin.me"
              target="_blank"
              rel="noopener"
              className="inline-flex w-fit items-center rounded-md border border-[#343a4c] bg-[#1a1e28] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-[#525d76] hover:bg-[#232938]"
            >
              Visit KikPin
            </a>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#b2bac9]">
            Alongside Inpainter Studio, I also build and maintain{" "}
            <a
              href="https://kikpin.me"
              target="_blank"
              rel="noopener"
              className="text-white underline decoration-[#475569] underline-offset-2 transition-colors hover:text-[#fda4af]"
            >
              KikPin
            </a>
            , a free multilingual Pinterest media downloader and browser-based creator toolkit
            designed with the same zero-upload, mobile-first philosophy.
          </p>
        </div>
      </section>

      {/* 4. How Our Zero-Upload Architecture Works */}
      <section aria-labelledby="architecture-heading" className="mt-10">
        <h2 id="architecture-heading" className="text-lg font-semibold text-white">
          How Our Zero-Upload Architecture Works
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {ARCHITECTURE_PILLARS.map((pillar) => (
            <div
              key={pillar.title}
              className="rounded-xl border border-[#232734] bg-[#111319] p-5"
            >
              <h3 className="text-sm font-semibold text-white">{pillar.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#a1a9ba]">{pillar.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Quick Tool Directory & Contact */}
      <section aria-labelledby="directory-heading" className="mt-10 border-t border-[#1e222d] pt-8">
        <h2 id="directory-heading" className="text-lg font-semibold text-white">
          Quick Tool Directory &amp; Contact
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#98a2b3]">
          Jump straight into any of the six client-side workspaces below. For feedback, bug
          reports, or collaboration notes, reach out via{" "}
          <a
            href="https://www.linkedin.com/in/ahmadfaraz-ai"
            target="_blank"
            rel="me noopener"
            className="text-[#e2e8f0] underline decoration-[#475569] underline-offset-2 hover:text-white"
          >
            Ahmad Faraz on LinkedIn
          </a>
          .
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_ROUTES.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="group rounded-lg border border-[#232734] bg-[#111319] p-4 transition-colors hover:border-[#3c4358] hover:bg-[#161922]"
            >
              <div className="flex items-center justify-between">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: t.accent }}
                />
                <span className="font-mono text-[10px] text-[#8d96a8]">{t.badge}</span>
              </div>
              <p className="mt-2 text-sm font-medium text-white group-hover:underline">
                {t.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8d96a8]">{t.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
