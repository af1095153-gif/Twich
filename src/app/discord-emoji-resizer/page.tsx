import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebAppSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { DiscordEmojiStudio } from "@/components/tools/DiscordEmojiStudio";

const TITLE = "Discord Emoji Resizer — 128x128 & Sub-256KB GIF Shrinker";
const DESCRIPTION =
  "Shrink Discord emojis to 128x128 under 256 KB or stickers to 320x320 under 512 KB. Tune GIF frame-rate and palette colors with live chat preview.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/discord-emoji-resizer",
});

const FAQS: FaqItem[] = [
  {
    question: "What is the exact Discord emoji size limit for PNG and GIF files?",
    answer:
      "Every custom server emoji must be square, recommended at 128×128 pixels, and strictly no heavier than 256 KB (262,144 bytes). Static PNGs easily pass, whereas animated GIFs often fail upload until frames or color tables are trimmed.",
  },
  {
    question: "How do I compress a GIF for Discord emoji under 256 KB without destroying quality?",
    answer:
      "Lower Color Palette quantization from 256 colors down to 64–96 shades first—flat cartoons rarely lose visible shading—and trim FPS/Frame-Keep rate by 20% to 40%. You can also click Auto-Fit Under 256 KB to test progressive presets automatically.",
  },
  {
    question: "What is the difference between a Discord emoji and a Discord sticker?",
    answer:
      "Emojis render inline inside sentences (22px), standalone jumbo messages (48px), and tiny message reactions (16px) with a 128×128 / 256 KB cap. Stickers display as much larger standalone stamps at 320×320 pixels with a 512 KB ceiling.",
  },
  {
    question: "Why preview on Dark, Ash, and Onyx Discord themes?",
    answer:
      "Discord users switch between classic Dark gray (#313338), deeper Ash (#1e1f22), and OLED-black Onyx (#090a0c). Dark ink outlines vanish on Onyx while bright sticker fringes glow on Dark, so flipping themes exposes contrast traps early.",
  },
  {
    question: "Do animated server emojis require Discord Nitro to use?",
    answer:
      "Any server owner can upload up to 50 animated emoji slots even without Server Boosts, though members need Discord Nitro (or Nitro Basic) to post animated reactions or use custom emojis across separate servers.",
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

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              Discord Emoji vs. Server Sticker Limits Comparison
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#252a42]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#151824] text-[#b5beff]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Property</th>
                    <th className="px-4 py-2.5 font-semibold">Custom Emoji</th>
                    <th className="px-4 py-2.5 font-semibold">Server Sticker</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222740] bg-[#10121a] text-[#cbd5e1]">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Target Canvas</td>
                    <td className="px-4 py-2.5 font-mono">128×128 px</td>
                    <td className="px-4 py-2.5 font-mono">320×320 px</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Hard File Size Cap</td>
                    <td className="px-4 py-2.5 font-mono text-emerald-300">256 KB max</td>
                    <td className="px-4 py-2.5 font-mono text-emerald-300">512 KB max</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">In-Chat Display</td>
                    <td className="px-4 py-2.5">16px reaction · 48px jumbo</td>
                    <td className="px-4 py-2.5">160px card display</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Accepted Formats</td>
                    <td className="px-4 py-2.5">PNG, JPG, GIF (animated)</td>
                    <td className="px-4 py-2.5">PNG, APNG, GIF</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Three Rules for Crisp Sub-256KB GIF Compression
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-[#a6adc4]">
              <li>
                <strong className="text-white">Shrink dimensions before trimming frames:</strong>{" "}
                Scaling a 480px GIF directly to 128×128 cuts pixel area by over 92%, eliminating most
                bloat instantly before any palette crunch begins.
              </li>
              <li>
                <strong className="text-white">Target 64–96 palette entries:</strong> Human eyes
                scarcely detect missing gradient shades inside a bouncing 16px reaction icon, yet
                halving the GIF color dictionary drops file size drastically.
              </li>
              <li>
                <strong className="text-white">Keep timing even when skipping frames:</strong> Our
                encoder redistributes original total animation length across kept frames so your
                reaction keeps its intended loop cadence rather than playing in fast-forward.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Adding Custom Emojis in Discord Server Settings
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#a6adc4]">
              <li>Click your server name at the top-left corner and choose <strong className="text-white">Server Settings</strong>.</li>
              <li>Open <strong className="text-white">Emoji</strong> (or <strong className="text-white">Stickers</strong> for 320px exports) from the left navigation rail.</li>
              <li>Press <strong className="text-white">Upload Emoji</strong> and select your green-passing <code className="font-mono text-xs">_emoji_128</code> file.</li>
              <li>Give it a short lowercase alias with no spaces (like <code className="font-mono text-xs">frog_hype</code>) so members autocomplete it cleanly.</li>
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Discord Emoji FAQs</h2>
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
