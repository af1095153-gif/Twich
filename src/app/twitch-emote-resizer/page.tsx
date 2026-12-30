import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildHowToSchema,
  buildWebAppSchema,
  type FaqItem,
  type HowToStep,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { TwitchEmoteStudio } from "@/components/tools/TwitchEmoteStudio";
import { RelatedTools } from "@/components/RelatedTools";

const TITLE = "Twitch Emote Resizer — 112/56/28 GIF, Badge & ZIP Maker";
const DESCRIPTION =
  "Export Twitch emotes at 112x112, 56x56, 28x28 or badges at 72/36/18 using Lanczos3 or pixel-art scaling. Test light/dark chat and export a neat ZIP.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/twitch-emote-resizer",
});

const STEPS: HowToStep[] = [
  {
    name: "Pick Emote Pack (112/56/28) or Badge Pack (72/36/18)",
    text: "Use the top-right switcher to choose whether you are exporting standard chat emotes or subscriber/cheer bit loyalty badges so all three output boxes size automatically.",
  },
  {
    name: "Drop your PNG illustration or looping GIF",
    text: "Upload your square master file (or click Load Sample Image / Sample GIF). Transparency trims cleanly so artwork fills every pixel slot evenly.",
  },
  {
    name: "Choose Lanczos3 sharpening or Pixel-Art scaling",
    text: "Painted digital emotes look sharpest with Lanczos3 + 28px/56px unsharp masking enabled. Switch to Pixel-Art Nearest-Neighbor for retro 16-bit sprites so edges stay crisp.",
  },
  {
    name: "Audit both Dark (#18181B) and Light (#F7F7F8) chat",
    text: "Inspect the side-by-side chat bubbles for blurry eyes or pale outer fringes. If the White-Fringe Edge Halo warning lights up, click Defringe Edges immediately.",
  },
  {
    name: "Download ZIP and submit inside Twitch Creator Dashboard",
    text: "Hit Download 3-Size ZIP, unzip the archive, open Creator Dashboard → Viewer Rewards → Emotes (or Loyalty Badges), choose Manual mode, and drop each file into its matching slot.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "Should I upload one auto-resized Twitch image or all three manual sizes?",
    answer:
      "Manual upload of 112×112, 56×56, and 28×28 delivers noticeably sharper eyes, highlights, and reaction outlines at 28px because Twitch's automatic server resizer applies softer filtering without unsharp masking. Use the ZIP bundle whenever visual polish matters.",
  },
  {
    question: "What are the exact Twitch sub badge, bit badge, and channel-point icon sizes?",
    answer:
      "Subscriber loyalty badges and Cheer Bit badges use three square transparent PNG slots: 72×72, 36×36, and 18×18 pixels. Channel point reward icons share the emote dimensions of 112×112, 56×56, and 28×28 pixels under 25 KB–1 MB depending on mode.",
  },
  {
    question: "What file size limits apply to static vs. animated Twitch emotes?",
    answer:
      "In Twitch auto-resize mode, static PNGs and animated GIFs allow up to 1 MB (112–4096px square). In manual 3-size upload mode, keep static PNGs lean (historically 25 KB–100 KB per slot) and animated GIFs strictly under 512 KB per slot with at most 60 frames.",
  },
  {
    question: "Does this Twitch emote resizer export animated GIF bundles too?",
    answer:
      "Yes. Drop any looping GIF to decode frames privately inside your browser and generate 112×112, 56×56, and 28×28 animated GIFs zipped together cleanly—zero server upload queue required.",
  },
  {
    question: "Why use Pixel-Art mode instead of Lanczos3 for sprite emotes?",
    answer:
      "Lanczos3 mathematically interpolates neighboring colors to smooth diagonal curves, which turns sharp retro sprites muddy and translucent. Nearest-Neighbor Pixel-Art scaling preserves crisp blocky corners faithfully with zero anti-aliasing blur.",
  },
  {
    question: "How do I fix white halos around transparent Twitch emotes?",
    answer:
      "Cutouts exported from white canvases leave faint semi-transparent ivory rim pixels clinging to the outer contour. They vanish on light mode yet glow brightly in Twitch's #18181B dark rail. Toggle Strip White Edge Fringe above to erase those outer halo pixels automatically.",
  },
  {
    question: "Why does my Twitch emote still look slightly fuzzy after resizing?",
    answer:
      "Twitch desktop chat displays emotes at just 28×28 CSS pixels—only 784 total squares. Thin sketch lines, subtle pastel shadows, and long words lose separation at that scale. Strengthen outer linework, crank value contrast, and verify inside the 28px dark chat preview before uploading.",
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
        data={buildHowToSchema({
          name: "How to Create & Package Twitch 112/56/28 Emotes as a ZIP",
          description:
            "Generate crisp static PNG or animated GIF emotes and 72/36/18 sub badges with Pica Lanczos3 sharpening and white-fringe cleanup.",
          path: "/twitch-emote-resizer",
          steps: STEPS,
          totalTime: "PT2M",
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
          Generate razor-sharp 112×112, 56×56, and 28×28 Twitch emotes — or flip to 72×72, 36×36,
          and 18×18 loyalty badges — using Lanczos3 sharpening or nearest-neighbor pixel mode,
          then grab all three files in one ZIP.
        </p>
      </div>

      <TwitchEmoteStudio />

      <div className="mt-14 space-y-12">
        <section>
          <h2 className="text-xl font-semibold text-white">
            Twitch Emote, Animated GIF &amp; Sub-Badge Specifications
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#b2a8c7]">
            Compare Twitch&apos;s Auto-Resize uploader against manual triple-size uploads to pick
            the cleanest path for chat emotes, loyalty badges, and animated rewards.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#2c223f]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#181324] text-[#d6beff]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Asset Category</th>
                  <th className="px-4 py-2.5 font-semibold">Manual Slot Sizes</th>
                  <th className="px-4 py-2.5 font-semibold">Format</th>
                  <th className="px-4 py-2.5 font-semibold">File / Frame Limit</th>
                  <th className="px-4 py-2.5 font-semibold">Recommended Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#251d36] bg-[#110e17] text-[#cbd5e1]">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Static Chat Emote</td>
                  <td className="px-4 py-2.5 font-mono">112 / 56 / 28 px</td>
                  <td className="px-4 py-2.5">PNG (Transparent)</td>
                  <td className="px-4 py-2.5 font-mono">≤1 MB auto (≤100 KB best)</td>
                  <td className="px-4 py-2.5 text-emerald-300">Lanczos3 + Unsharp</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Animated Chat Emote</td>
                  <td className="px-4 py-2.5 font-mono">112 / 56 / 28 px</td>
                  <td className="px-4 py-2.5">Looping GIF</td>
                  <td className="px-4 py-2.5 font-mono">512 KB/slot · ≤60 frames</td>
                  <td className="px-4 py-2.5">ZIP manual export</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Sub &amp; Bit Loyalty Badge</td>
                  <td className="px-4 py-2.5 font-mono">72 / 36 / 18 px</td>
                  <td className="px-4 py-2.5">PNG (Transparent)</td>
                  <td className="px-4 py-2.5 font-mono">≤25 KB ideal</td>
                  <td className="px-4 py-2.5 text-emerald-300">Bold silhouette</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Pixel-Art Sprite Emote</td>
                  <td className="px-4 py-2.5 font-mono">112 / 56 / 28 px</td>
                  <td className="px-4 py-2.5">PNG / GIF</td>
                  <td className="px-4 py-2.5 font-mono">Exact integer ratio</td>
                  <td className="px-4 py-2.5 text-emerald-300">Nearest-Neighbor</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Export &amp; Upload Twitch Emotes Manually (5 Steps)
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, i) => (
                  <li
                    key={step.name}
                    id={`step-${i + 1}`}
                    className="rounded-lg border border-[#2c223f] bg-[#130f1c] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#9146ff]/25 font-mono text-xs font-bold text-[#d6beff]">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{step.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#b2a8c7]">{step.text}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Why Manual 28px Sharpening Beats Auto-Resize
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#b2a8c7]">
                Around four out of five desktop viewers read chat emotes at exactly 28×28 CSS
                pixels, and subscriber badges squeeze all the way down to 18×18 pixels right beside
                every username. Collapsing a 1024px hand-drawn canvas through Twitch&apos;s generic
                bilinear scaler blurs pupils, fangs, and expressive brows into soft smudges.
                Running Pica&apos;s Lanczos3 kernel paired with gentle unsharp masking exclusively
                on the 56px and 28px slots restores crisp separation without introducing ringing
                artifacts or oversized PNG payloads.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Common Twitch Upload Errors &amp; Quick Fixes
              </h2>
              <div className="mt-3 space-y-3 text-sm text-[#b2a8c7]">
                <p>
                  <strong className="text-white">Animated GIF rejected (&ldquo;Over 60 frames&rdquo;):</strong>{" "}
                  Twitch strictly rejects GIF loops containing 61 or more frames even when under
                  512 KB. Trim duplicate still frames in your source timeline first so the loop
                  lands cleanly between 16 and 40 frames.
                </p>
                <p>
                  <strong className="text-white">Dark sticker shows bright white rim:</strong>{" "}
                  Always test on <span className="font-mono text-white">#18181B</span> dark chat
                  before hitting Upload. If pale fringes stand out, check Strip White Edge Fringe
                  above—our pixel pass clears pale alpha-adjacent halo pixels without touching bright
                  eye highlights or teeth enclosed safely inside black outlines.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Twitch Resizer FAQs</h2>
            <div className="space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-lg border border-[#2c223f] bg-[#130f1c] p-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                    <span>{faq.question}</span>
                    <span className="text-[#a970ff] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#b2a8c7]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <RelatedTools currentHref="/twitch-emote-resizer" />
    </div>
  );
}
