import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebAppSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { DiscordBannerStudio } from "@/components/tools/DiscordBannerStudio";

const TITLE = "Discord Banner Resizer — 960x540 & 600x240 Safe Studio";
const DESCRIPTION =
  "Frame Discord server banners (960x540), Nitro profile banners (600x240), and invite splashes (1920x1080) with avatar and title overlap guides.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/discord-banner-resizer",
});

const FAQS: FaqItem[] = [
  {
    question: "What is the exact Discord banner size for servers vs. personal profiles?",
    answer:
      "Server banners placed above the channel list require a 16:9 canvas at 960×540 pixels (or 1920×1080 at 2× sharpness). Personal Nitro profile banners use a wider 5:2 strip at 600×240 pixels minimum so the card spans edge to edge without awkward letterbox bars.",
  },
  {
    question: "Which parts of a Discord Nitro profile banner get covered by the avatar?",
    answer:
      "Your circular profile picture and green/idle status indicator overlap the bottom-left zone—roughly the leftmost 140 pixels horizontally and bottom half vertically. Avoid putting faces, handles, or logos in that bottom-left quadrant.",
  },
  {
    question: "What Boost Level unlocks Discord server banners and invite splashes?",
    answer:
      "Server Invite Backgrounds (splashes) unlock first at Boost Level 1 (2 boosts). Static Server Banners appear at Boost Level 2 (7 boosts), while animated GIF server banners unlock at Boost Level 3 (14 boosts). Personal profile banners need Nitro instead of boosts.",
  },
  {
    question: "Why does Discord's desktop channel title darken the top of my server banner?",
    answer:
      "Discord overlays a vertical black gradient scrim across the top 22%–25% of every server banner so white server titles and dropdown arrows stay readable. Center key emblems and taglines inside the dashed safe rectangle below the header bar.",
  },
  {
    question: "Can I crop an animated GIF banner directly in this studio?",
    answer:
      "Yes. Drop any animated GIF wallpaper, drag it clear of the avatar cutout or invite card modal, pick Animated GIF output, and export directly in your browser without re-uploading to third-party servers.",
  },
];

export default function DiscordBannerPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Discord Banner Safe-Zone Resizer",
          path: "/discord-banner-resizer",
          description: DESCRIPTION,
          featureList: [
            "Server Banner (960x540), Nitro Profile (600x240), and Invite Splash (1920x1080) presets",
            "Live circular profile avatar & status dot overlap cutout",
            "Server title header gradient bar safe-zone overlay",
            "Pointer drag, pan, zoom, and PNG/JPG/GIF local export",
          ],
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Discord Banner Resizer", path: "/discord-banner-resizer" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#9da5bf]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#a5b4fc]">Discord Banner Resizer</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Discord Banner Resizer with Live Safe-Zone Overlays
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#a6adc4]">
          Stop losing faces behind profile avatars or severing logos underneath channel header
          gradients. Drag and zoom artwork right beneath Discord&apos;s exact overlap masks for
          Server, Nitro Profile, and Invite Splash banners.
        </p>
      </div>

      <DiscordBannerStudio />

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              Desktop vs. Mobile Discord Safe-Zone Coordinates
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#252a42]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#151824] text-[#b5beff]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Placement</th>
                    <th className="px-4 py-2.5 font-semibold">Dimensions (Ratio)</th>
                    <th className="px-4 py-2.5 font-semibold">Blocked Zone</th>
                    <th className="px-4 py-2.5 font-semibold">Requirement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222740] bg-[#10121a] text-[#cbd5e1]">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Server Banner</td>
                    <td className="px-4 py-2.5 font-mono">960×540 (16:9)</td>
                    <td className="px-4 py-2.5">Top 130px gradient bar</td>
                    <td className="px-4 py-2.5">Boost Lvl 2 (Lvl 3 GIF)</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Nitro Profile Banner</td>
                    <td className="px-4 py-2.5 font-mono">600×240 (5:2)</td>
                    <td className="px-4 py-2.5">Bottom-left 140×120 circle</td>
                    <td className="px-4 py-2.5">Discord Nitro</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Invite Background</td>
                    <td className="px-4 py-2.5 font-mono">1920×1080 (16:9)</td>
                    <td className="px-4 py-2.5">Center modal card (~52%)</td>
                    <td className="px-4 py-2.5">Boost Lvl 1</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Troubleshooting Cropped Text &amp; Blurry Uploads
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#a6adc4]">
              Mobile profile drawers shrink wide 5:2 banners tightly across phone widths, so fine
              subtitle fonts quickly turn unreadable. Place focal subjects cleanly in the upper-right
              two-thirds of a Nitro banner and stick to PNG export for crisp geometric lettering or
              JPG for moody night photography. If a Discord server banner looks soft on retina
              displays, pick the 1920×1080 Invite Splash preset (identical 16:9 ratio) to feed
              Discord&apos;s compressor double the source sharpness.
            </p>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Discord Banner FAQs</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border border-[#252a42] bg-[#121520] p-4"
              >
                <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-[#818cf8] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-[#a6adc4]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
