import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebAppSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { TwitchEmoteStudio } from "@/components/tools/TwitchEmoteStudio";

const TITLE = "Twitch Emote Resizer — 112/56/28 GIF, Badge & ZIP Maker";
const DESCRIPTION =
  "Export Twitch emotes at 112x112, 56x56, 28x28 or badges at 72/36/18 using Lanczos3 or pixel-art scaling. Test light/dark chat and export a neat ZIP.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/twitch-emote-resizer",
});

const FAQS: FaqItem[] = [
  {
    question: "Should I upload a single file to Twitch auto-resize or all three manual sizes?",
    answer:
      "Manual upload of 112×112, 56×56, and 28×28 gives noticeably crisper outlines at 28px because Twitch's server-side downscaler uses a softer filter without targeted sharpening. Upload all three files from the ZIP pack when fine eyes, reactions, or lettering matter.",
  },
  {
    question: "What dimensions do Twitch subscriber, bit, and channel-point badges require?",
    answer:
      "Subscriber and Cheer Bit badges use a smaller triple-tier format: 72×72, 36×36, and 18×18 pixels in transparent PNG. Toggle Badges mode in the top toolbar above to export those exact three sizes in one bundle.",
  },
  {
    question: "Does this Twitch emote resizer support animated GIF emotes?",
    answer:
      "Yes. Drop any looping GIF to decode every frame locally and regenerate 112×112, 56×56, and 28×28 animated GIFs zipped together. Keep animations under 60 frames and 512 KB per manual slot (or 1 MB in Twitch auto-resize).",
  },
  {
    question: "Why use Pixel-Art mode instead of Lanczos3 for retro emotes?",
    answer:
      "Lanczos3 blends neighboring colors to smooth diagonal lines, which turns crisp 16-bit sprites blurry and muddy. Nearest-Neighbor Pixel-Art mode duplicates hard pixel blocks faithfully with zero anti-aliasing haze.",
  },
  {
    question: "What triggers the White-Fringe Edge Halo warning?",
    answer:
      "When an illustration was cut out from a bright white background, semi-transparent pale pixels often cling to its outer silhouette. Those rims stay invisible on light backgrounds yet glow sharply in Twitch Dark Mode chat. Click Defringe Edges to clear them immediately.",
  },
];

export default function TwitchEmotePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Twitch Emote & Sub-Badge ZIP Packager",
          path: "/twitch-emote-resizer",
          description: DESCRIPTION,
          featureList: [
            "Simultaneous 112/56/28 emote and 72/36/18 badge export",
            "Lanczos3 Pica resampling with 28px/56px unsharp mask",
            "Pixel-Art Nearest-Neighbor scaling toggle",
            "White-fringe edge halo detector with one-click defringe",
            "One-click JSZip download bundle and animated GIF support",
          ],
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Twitch Emote Resizer", path: "/twitch-emote-resizer" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#a69cb8]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#c4b5fd]">Twitch Emote Resizer</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Twitch Emote Resizer &amp; Sub-Badge ZIP Packager
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#b2a8c7]">
          Generate razor-sharp 112×112, 56×56, and 28×28 Twitch emotes — or flip to 72×72,
          36×36, and 18×18 loyalty badges — using Lanczos3 sharpening or nearest-neighbor pixel
          mode, then grab all three files in one ZIP.
        </p>
      </div>

      <TwitchEmoteStudio />

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              Auto-Resize vs. Manual 3-Size Quality Breakdown
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#2c223f]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#181324] text-[#d6beff]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Criteria</th>
                    <th className="px-4 py-2.5 font-semibold">Twitch Auto-Resize</th>
                    <th className="px-4 py-2.5 font-semibold">Manual 3-Size Pack (ZIP)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#251d36] bg-[#110e17] text-[#cbd5e1]">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Uploaded Files</td>
                    <td className="px-4 py-2.5">1 square file (112–4096px)</td>
                    <td className="px-4 py-2.5">112px, 56px &amp; 28px slots</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">28px Eye / Text Crispness</td>
                    <td className="px-4 py-2.5">Softer generic filter</td>
                    <td className="px-4 py-2.5 text-emerald-300">Targeted Lanczos3 + unsharp</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Sprite / Pixel-Art Support</td>
                    <td className="px-4 py-2.5">Blurs hard edges</td>
                    <td className="px-4 py-2.5 text-emerald-300">True Nearest-Neighbor pixels</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Animated GIF Cap</td>
                    <td className="px-4 py-2.5 font-mono">1 MB / ≤60 frames</td>
                    <td className="px-4 py-2.5 font-mono">512 KB per slot / ≤60 frames</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Why 28px Sharpening &amp; Light/Dark Checks Save Revisions
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#b2a8c7]">
              Roughly eighty percent of desktop Twitch chat renders emotes at exactly 28×28 CSS
              pixels. When a 1000px digital painting collapses straight down to 784 total pixels,
              facial highlights flatten out and sticker cutouts expose bright white edge bleed on
              Twitch&apos;s <code className="font-mono text-xs">#18181B</code> charcoal chat rail.
              Checking both dark and light bubbles side by side lets you catch haloing and fix
              contrast locally before pushing to Creator Dashboard.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Uploading Your ZIP Files in Twitch Creator Dashboard
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#b2a8c7]">
              <li>Extract the downloaded <code className="font-mono text-xs">_twitch_emote_pack.zip</code> archive on your computer.</li>
              <li>Open <strong className="text-white">Creator Dashboard → Viewer Rewards → Emotes</strong> (or <strong className="text-white">Loyalty Badges</strong>).</li>
              <li>Switch the uploader from <em>Auto-Resize</em> to <strong className="text-white">Manual</strong> and drop <code className="font-mono text-xs">_112</code>, <code className="font-mono text-xs">_56</code>, and <code className="font-mono text-xs">_28</code> into their matching boxes.</li>
              <li>Type the emote code suffix, confirm both light and dark thumbnails, and press Upload.</li>
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Twitch Resizer FAQs</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border border-[#2c223f] bg-[#130f1c] p-4"
              >
                <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-[#a970ff] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-[#b2a8c7]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
