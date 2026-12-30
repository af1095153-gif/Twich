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
import { DiscordEmojiStudio } from "@/components/tools/DiscordEmojiStudio";
import { RelatedTools } from "@/components/RelatedTools";

const TITLE = "Discord Emoji Resizer — 128x128 & Sub-256KB GIF Shrinker";
const DESCRIPTION =
  "Shrink Discord emojis to 128x128 under 256 KB or stickers to 320x320 under 512 KB. Tune GIF frame-rate and palette colors with live chat preview.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/discord-emoji-resizer",
});

const STEPS: HowToStep[] = [
  {
    name: "Pick Emoji (128px / 256 KB) or Sticker (320px / 512 KB)",
    text: "Use the top-right toggle to lock either Discord's strict 256 KB custom emoji cap or the larger 512 KB server sticker ceiling before loading media.",
  },
  {
    name: "Drop your PNG artwork or oversized animated GIF",
    text: "Drag any square or widescreen clip onto the workspace (or click Load Sample Image (GIF)). Auto-Trim clears wasted transparent margins immediately.",
  },
  {
    name: "Shrink palette shades and frame rate to turn the meter green",
    text: "For heavy animated GIFs, drag Color Palette toward 64–128 colors and lower FPS/Frame-Keep rate — or press Auto-Fit Under Limit to test progressive presets automatically.",
  },
  {
    name: "Verify contrast across Dark, Ash, and Onyx Discord themes",
    text: "Toggle all three theme pills to inspect both the 48px standalone jumbo emoji and the tiny 16px reaction pill badge before saving.",
  },
  {
    name: "Upload inside Discord Server Settings",
    text: "Download your passing file, open Discord → Server Settings → Emoji (or Stickers), click Upload Emoji, and pick a short lowercase alias without spaces.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "Why does Discord reject my GIF even when normal messages allow 10–20 MB?",
    answer:
      "Discord separates chat attachment limits from custom reaction assets. Normal message uploads permit up to 20 MB (previously 10 MB) on free accounts and more with Nitro, whereas custom server emojis are locked strictly to 256 KB (262,144 bytes) and stickers to 512 KB across every single subscription tier.",
  },
  {
    question: "How do I compress a GIF for a Discord emoji under 256 KB without turning it into mush?",
    answer:
      "Always scale dimensions first: collapsing a 512×512 GIF down to 128×128 instantly strips 94% of total pixel area with zero lost chat sharpness. Next trim the palette from 256 shades down to 64–96 colors, and only reduce frame count last while keeping loop timing evenly redistributed.",
  },
  {
    question: "Does Discord Nitro raise the 256 KB custom emoji upload ceiling?",
    answer:
      "No. Nitro and Nitro Basic unlock cross-server usage, animated emoji posting, and larger message uploads (50 MB / 1 GB), but Server Settings still rejects any custom emoji heavier than 256 KB or any custom sticker exceeding 512 KB.",
  },
  {
    question: "What is the exact difference between a Discord emoji and a Discord sticker?",
    answer:
      "Custom emojis appear inline inside sentences (22px), solo jumbo messages (48px), and message reaction pills (16px) at 128×128 px / 256 KB. Server stickers render as standalone 160px stamps exported at 320×320 px under 512 KB (maximum 5 seconds loop).",
  },
  {
    question: "Should I preview emojis on Dark, Ash, and Onyx Discord themes?",
    answer:
      "Yes. Discord members routinely flip between classic Dark (#313338), deeper Ash (#1e1f22), and OLED-black Onyx (#090a0c). Dark ink lettering vanishes invisibly against Onyx while uncleaned sticker fringes pop glaringly bright on Dark.",
  },
  {
    question: "Does shrinking frame rate make my animated reaction play faster?",
    answer:
      "No. When our encoder skips frames according to your FPS slider, it divides the original total animation duration evenly across the retained frames so the bounce, wave, or head-nod loop preserves its original tempo.",
  },
  {
    question: "How many custom emoji slots does a free Discord server start with?",
    answer:
      "Every unboosted Discord community includes 50 static emoji slots plus 50 animated emoji slots (100 total). Server Boost Level 1 doubles that ceiling to 100 static / 100 animated slots, Level 2 raises it to 150 each, and Level 3 unlocks 250 static plus 250 animated slots.",
  },
];

export default function DiscordEmojiPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Discord Emoji & Sub-256KB GIF Compressor",
          path: "/discord-emoji-resizer",
          description: DESCRIPTION,
          featureList: [
            "Strict 256 KB emoji and 512 KB sticker byte meter",
            "Animated GIF FPS frame-skip and 32-256 color quantizer",
            "One-click Auto-Fit Under Limit optimizer",
            "Live Discord Dark, Ash, and Onyx message & reaction pill preview",
          ],
        })}
      />
      <JsonLdScript
        data={buildHowToSchema({
          name: "How to Compress & Resize a Discord GIF Emoji Under 256 KB",
          description:
            "Shrink static PNGs and heavy looping GIFs to exact 128×128 px under Discord's 256 KB ceiling (or 320×320 stickers under 512 KB).",
          path: "/discord-emoji-resizer",
          steps: STEPS,
          totalTime: "PT2M",
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Discord Emoji Resizer", path: "/discord-emoji-resizer" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#9da5bf]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#a5b4fc]">Discord Emoji Resizer</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Discord Emoji Resizer &amp; Sub-256KB GIF Compressor
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#a6adc4]">
          Beat Discord&apos;s unforgiving 256 KB cap on 128×128 animated GIF emojis — or switch to
          320×320 server stickers (512 KB limit). Dial FPS and color tables while checking Dark,
          Ash, and Onyx chat contrast live.
        </p>
      </div>

      <DiscordEmojiStudio />

      <div className="mt-14 space-y-12">
        <section>
          <h2 className="text-xl font-semibold text-white">
            Discord GIF &amp; Upload Limits by Tier (2026 Cheat Sheet)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#a6adc4]">
            Custom emoji and sticker caps never increase with Nitro subscriptions—here is how every
            Discord slot compares side by side.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#252a42]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151824] text-[#b5beff]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Discord Slot</th>
                  <th className="px-4 py-2.5 font-semibold">Recommended Canvas</th>
                  <th className="px-4 py-2.5 font-semibold">Free Account Cap</th>
                  <th className="px-4 py-2.5 font-semibold">Nitro Cap</th>
                  <th className="px-4 py-2.5 font-semibold">Chat Display Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222740] bg-[#10121a] text-[#cbd5e1]">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Custom Server Emoji</td>
                  <td className="px-4 py-2.5 font-mono">128×128 px (1:1)</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">256 KB hard cap</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">256 KB hard cap</td>
                  <td className="px-4 py-2.5">16px pill · 48px jumbo</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Server Sticker</td>
                  <td className="px-4 py-2.5 font-mono">320×320 px (1:1)</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">512 KB (≤5s loop)</td>
                  <td className="px-4 py-2.5 font-mono text-emerald-300">512 KB (≤5s loop)</td>
                  <td className="px-4 py-2.5">160px card stamp</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Chat Attachment GIF</td>
                  <td className="px-4 py-2.5 font-mono">Any aspect ratio</td>
                  <td className="px-4 py-2.5 font-mono">10–20 MB</td>
                  <td className="px-4 py-2.5 font-mono">50 MB / 1 GB</td>
                  <td className="px-4 py-2.5">Embedded player</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Accepted Emoji Formats</td>
                  <td className="px-4 py-2.5 font-mono">Square RGBA</td>
                  <td className="px-4 py-2.5">PNG, JPG, GIF</td>
                  <td className="px-4 py-2.5">PNG, JPG, Animated GIF</td>
                  <td className="px-4 py-2.5">Auto-scaled by client</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Shrink &amp; Upload Discord Emojis Under 256 KB (5 Steps)
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, i) => (
                  <li
                    key={step.name}
                    id={`step-${i + 1}`}
                    className="rounded-lg border border-[#252a42] bg-[#121520] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#5865f2]/25 font-mono text-xs font-bold text-[#c7d2fe]">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{step.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#a6adc4]">{step.text}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Scale → Quantize → Skip Frames: Optimal Compression Order
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#a6adc4]">
                Most online compressors hand you one vague &ldquo;quality&rdquo; slider and make you
                guess blindly. Tackling a 3 MB reaction GIF in the right mathematical order cuts
                byte size drastically while preserving sharp bounce energy:
              </p>
              <ul className="mt-3 space-y-2 text-sm text-[#a6adc4]">
                <li>
                  <strong className="text-white">1. Downscale to 128×128 first:</strong> Dropping
                  from 512px to 128px slashes raw pixel count by 93.7% instantly—the single biggest
                  win with zero visible blur in chat.
                </li>
                <li>
                  <strong className="text-white">2. Quantize palette entries to 64–96 shades:</strong>{" "}
                  Cartoon memes and streamer mascots rarely span 256 unique hues inside a tiny 16px
                  reaction badge, so trimming the dictionary shrinks LZW entropy cleanly.
                </li>
                <li>
                  <strong className="text-white">3. Drop frames evenly as a final lever:</strong>{" "}
                  Reducing cadence from 100% toward 55%–70% shaves another third off final byte size
                  while maintaining even loop timing across kept frames.
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Troubleshooting Common Discord Emoji Errors
              </h2>
              <div className="mt-3 space-y-3 text-sm text-[#a6adc4]">
                <p>
                  <strong className="text-white">&ldquo;Image must be smaller than 256 KB&rdquo;:</strong>{" "}
                  Watch the live budget meter—even 257 KB gets bounced automatically by Discord&apos;s
                  API. Hit <strong className="text-white">Auto-Fit Under 256 KB</strong> to step down
                  frame rate and color depth until the bar turns bright emerald with safe headroom.
                </p>
                <p>
                  <strong className="text-white">Black ink lines invisible on OLED Onyx:</strong>{" "}
                  Members running Discord&apos;s Onyx theme see pure <span className="font-mono text-white">#090A0C</span> backgrounds. Add a thin pale rim around black text memes or test all three theme buttons before saving to Server Settings.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Discord Emoji FAQs</h2>
            <div className="space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-lg border border-[#252a42] bg-[#121520] p-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                    <span>{faq.question}</span>
                    <span className="text-[#818cf8] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#a6adc4]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <RelatedTools currentHref="/discord-emoji-resizer" />
    </div>
  );
}
