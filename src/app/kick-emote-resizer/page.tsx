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
import { KickEmoteStudio } from "@/components/tools/KickEmoteStudio";
import { RelatedTools } from "@/components/RelatedTools";

const TITLE = "Kick Emote Resizer — 500x500 Animated GIF & PNG Studio";
const DESCRIPTION =
  "Crop and resize Kick emotes and sub badges to exact 500x500 px under 1 MB. Auto-trim transparency, compress GIFs, and preview inside live Kick chat.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/kick-emote-resizer",
});

const STEPS: HowToStep[] = [
  {
    name: "Bring your Kick sticker, loyalty badge, or looping clip",
    text: "Drag any square or rectangular PNG, WebP, JPG, or looping clip onto the studio dropbox, or click Load Sample Image to exercise instant margin cropping.",
  },
  {
    name: "Trim dead alpha margins and drag to recenter",
    text: "Leave Auto-Trim Padding switched on to strip blank edges so your character occupies the full 500×500 box, then drag the artwork or tweak Safe Margin (4%–8%).",
  },
  {
    name: "Verify readability across 32px, 64px, and 128px",
    text: "Inspect the simulated Kick emerald chatbox. Confirm facial gestures, brief callouts, and bold ink contours stay legible beside the subscriber emblem.",
  },
  {
    name: "Dial looping animations strictly beneath 1 MB",
    text: "Watch the emerald 1 MB meter underneath your preview. If an animated reaction exceeds 1,048,576 bytes, lower Color Palette or Frame Keep Rate until it clears green.",
  },
  {
    name: "Publish inside Kick Creator Dashboard",
    text: "Save your _kick_500x500 file, head to Creator Dashboard → Community → Emotes, lock in your permanent channel prefix, assign a capitalized suffix, and submit for review.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "What size do Kick emotes need to be in 2026?",
    answer:
      "Kick takes one square submission sized 500×500 pixels weighing strictly under 1 MB. Kick's CDN automatically scales that single high-resolution master down to 32×32, 64×64, and 128×128 across web, desktop, iOS, and Android stream rooms.",
  },
  {
    question: "How many channel and subscriber emotes does Kick allow?",
    answer:
      "Standard Kick broadcasters unlock up to 60 free room-specific channel emotes usable by everyone inside that stream. Once you hit Kick Affiliate or Verified partner status, you unlock 24 additional subscriber-only global emotes (84 total custom slots).",
  },
  {
    question: "What is Kick's animated emote size limit and ideal frame duration?",
    answer:
      "Looping Kick animations share the exact 500×500 square dimension and 1,048,576-byte (1 MB) ceiling as stills. Short seamless loops running 10 to 18 frames deliver snappy bounce energy inside fast IRL or esports feeds without blowing past the cap.",
  },
  {
    question: "Why does Kick force streamers to choose a permanent channel prefix?",
    answer:
      "Kick combines your unique channel prefix (such as 'kpx') with each emote's suffix ('kpxHype') to prevent viewers from accidentally firing stickers during everyday sentences. Choose a short 3–5 letter prefix carefully because Kick blocks removing prefixes later.",
  },
  {
    question: "Can I resize Kick subscriber loyalty badges with this utility?",
    answer:
      "Yes. Loyalty badges representing 1-month, 3-month, 6-month, or 1-year Kick subscriptions also expect clean square transparent PNG submissions up to 500×500 under 1 MB. Check clarity inside the miniature badge icon beside the username in our simulator.",
  },
  {
    question: "Why do my Kick emotes appear smaller than competing streamers?",
    answer:
      "Illustration apps such as Procreate, Krita, and Clip Studio frequently export generous invisible borders around drawn characters. Auto-Trim Padding slices away that dead margin so the actual mascot spans corner to corner inside the 500×500 export.",
  },
  {
    question: "How long does Kick moderation review take for new emotes?",
    answer:
      "Kick staff typically evaluate newly submitted channel assets within 24 to 48 hours. Clean original mascots without copyrighted brand trademarks, offensive lettering, or impersonation badges usually receive fastest clearance.",
  },
];

export default function KickEmotePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Kick Emote Resizer Studio",
          path: "/kick-emote-resizer",
          description: DESCRIPTION,
          featureList: [
            "Exact 500x500 PNG and animated GIF export",
            "Auto-trim invisible transparent padding",
            "GPU-accelerated drag-to-recenter square cropper",
            "Live 1 MB Kick file-size compliance meter",
            "Kick dark-mode chat and 32/64/128px display simulator",
          ],
        })}
      />
      <JsonLdScript
        data={buildHowToSchema({
          name: "How to Resize & Upload 500×500 Emotes for Kick",
          description:
            "Prepare static PNG and animated GIF emotes under Kick's 1 MB cap with auto-trimmed padding and live dark-chat inspection.",
          path: "/kick-emote-resizer",
          steps: STEPS,
          totalTime: "PT2M",
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Kick Emote Resizer", path: "/kick-emote-resizer" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#8fa191]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#8bff61]">Kick Emote Resizer</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Kick Emote Resizer for 500×500 Static &amp; Animated Emotes
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#a6b5a7]">
          Kick asks for a single crisp 500×500 square file under 1 MB. Strip dead transparent
          borders, squeeze multi-frame loops into budget, and inspect readability at 32/64/128px
          inside simulated Kick dark chat.
        </p>
      </div>

      <KickEmoteStudio />

      <div className="mt-14 space-y-12">
        <section>
          <h2 className="text-xl font-semibold text-white">
            Kick Emote Quota &amp; Loyalty Badge Specification Matrix (2026)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#a6b5a7]">
            Kick simplifies broadcast branding by requiring one sharp 500×500 master file per slot
            instead of separate manual resolution boxes. Review every quota and badge rule below.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#223222]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#131a14] text-[#8bff61]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Kick Stream Asset</th>
                  <th className="px-4 py-2.5 font-semibold">Master Canvas</th>
                  <th className="px-4 py-2.5 font-semibold">Encoding</th>
                  <th className="px-4 py-2.5 font-semibold">Ceiling</th>
                  <th className="px-4 py-2.5 font-semibold">Broadcaster Eligibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1d2b1d] bg-[#0f1310] text-[#cbd5e1]">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Community Room Emote</td>
                  <td className="px-4 py-2.5 font-mono">500×500 px</td>
                  <td className="px-4 py-2.5">Lossless PNG</td>
                  <td className="px-4 py-2.5 font-mono">1 MB</td>
                  <td className="px-4 py-2.5">60 slots (every account)</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Animated Reaction Loop</td>
                  <td className="px-4 py-2.5 font-mono">500×500 px</td>
                  <td className="px-4 py-2.5">Animated GIF</td>
                  <td className="px-4 py-2.5 font-mono">1 MB</td>
                  <td className="px-4 py-2.5">Shared within room quota</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Subscriber Global Emote</td>
                  <td className="px-4 py-2.5 font-mono">500×500 px</td>
                  <td className="px-4 py-2.5">PNG or GIF</td>
                  <td className="px-4 py-2.5 font-mono">1 MB</td>
                  <td className="px-4 py-2.5">24 slots (Affiliate / Verified)</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Tenure Loyalty Badge</td>
                  <td className="px-4 py-2.5 font-mono">500×500 px</td>
                  <td className="px-4 py-2.5">Alpha PNG</td>
                  <td className="px-4 py-2.5 font-mono">1 MB</td>
                  <td className="px-4 py-2.5">1m, 3m, 6m, 1y milestones</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">CDN Chat Rendition</td>
                  <td className="px-4 py-2.5 font-mono">32 / 64 / 128 px</td>
                  <td className="px-4 py-2.5">Automatic</td>
                  <td className="px-4 py-2.5 font-mono">—</td>
                  <td className="px-4 py-2.5">Mobile, desktop &amp; POP-out</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Package &amp; Submit Kick Emotes (5 Steps)
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, i) => (
                  <li
                    key={step.name}
                    id={`step-${i + 1}`}
                    className="rounded-lg border border-[#223222] bg-[#101411] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#53fc18]/18 font-mono text-xs font-bold text-[#8bff61]">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{step.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#a6b5a7]">{step.text}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Prefix Naming Strategy &amp; Subscriber Tier Planning
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#b2c0b3]">
                Before adding your inaugural sticker pack, lock down a memorable three-to-five
                character channel prefix inside Kick settings—once registered, prefixes stay glued
                permanently to your broadcast identity. Pair lowercase prefixes with capitalized
                reaction suffixes (for example <code className="font-mono text-[#8bff61]">zoxPog</code>,{" "}
                <code className="font-mono text-[#8bff61]">zoxFail</code>,{" "}
                <code className="font-mono text-[#8bff61]">zoxGG</code>) so autocomplete suggestions
                surface immediately as viewers begin typing mid-broadcast. Reserve your 24 Affiliate
                or Verified subscriber slots for signature animated loops and insider catchphrases,
                leaving the 60 community slots stocked with expressive everyday reactions everyone
                can spam during raids, clutches, and IRL meetups.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Solving Common Kick Rejection &amp; Quality Complaints
              </h2>
              <div className="mt-3 space-y-3 text-sm text-[#b2c0b3]">
                <p>
                  <strong className="text-white">Blurry upscale when reusing legacy exports:</strong>{" "}
                  Broadcasters importing old 112px downloads into Kick&apos;s 500×500 box end up
                  with smeared eyebrows inside the large picker modal. Always pull your
                  illustrator&apos;s original 1024px+ layered master file when preparing Kick
                  graphics.
                </p>
                <p>
                  <strong className="text-white">Stuck above 1 MB on multi-frame clips:</strong>{" "}
                  Unoptimized 30 FPS screen captures skyrocket past 1 MB at 500px dimensions. Bring
                  Color Palette down toward 64–96 shades and drop Frame Keep Rate toward 60%–75% to
                  maintain lively tempo cleanly within 700–920 KB.
                </p>
                <p>
                  <strong className="text-white">Hard-to-read captions during hype trains:</strong>{" "}
                  Words exceeding four bold letters collapse into unreadable gray blocks at 32px
                  speed. Rely on exaggerated eyes, punchy symbols, and dark ink borders backed by
                  tight auto-trimming so every emote punches cleanly across Kick&apos;s obsidian
                  feed.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Kick Emote FAQs</h2>
            <div className="space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-lg border border-[#223222] bg-[#101411] p-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                    <span>{faq.question}</span>
                    <span className="text-[#53fc18] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#a6b5a7]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <RelatedTools currentHref="/kick-emote-resizer" />
    </div>
  );
}
