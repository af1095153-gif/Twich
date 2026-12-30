import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebAppSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { KickEmoteStudio } from "@/components/tools/KickEmoteStudio";

const TITLE = "Kick Emote Resizer — 500x500 Animated GIF & PNG Studio";
const DESCRIPTION =
  "Crop and resize Kick emotes and sub badges to exact 500x500 px under 1 MB. Auto-trim transparency, compress GIFs, and preview inside live Kick chat.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/kick-emote-resizer",
});

const FAQS: FaqItem[] = [
  {
    question: "What size do Kick emotes need to be in 2026?",
    answer:
      "Kick accepts a single square master upload sized 500×500 pixels with a strict 1 MB maximum file size. Static graphics use transparent PNG (or WebP converted to PNG here), while animated channel emotes must be exported as looping GIF files under 1 MB.",
  },
  {
    question: "What is the Kick animated emote size limit?",
    answer:
      "Animated Kick emotes share the 500×500 square canvas and 1,048,576-byte (1 MB) ceiling. Because 500px GIF frames store substantially more color indices than 112px Twitch files, trimming frame rate or reducing palette colors between 64 and 128 shades is the fastest fix when uploads reject.",
  },
  {
    question: "Why do my Kick emotes look tiny compared to other streamers?",
    answer:
      "Most drawing apps export a square canvas padded with 10% to 25% empty transparent space around the artwork. Turning on Auto-Trim Padding removes invisible outer margins so the character fills the entire 500×500 frame and renders noticeably larger at 28px–32px in Kick chat.",
  },
  {
    question: "Can I resize Kick subscriber badges with this tool too?",
    answer:
      "Yes. Upload your loyalty badge icon, keep Auto-Trim enabled, verify readability inside the tiny inline subscriber badge slot in the chat simulator, and export a crisp square 500×500 PNG under 1 MB ready for Kick Creator Dashboard.",
  },
  {
    question: "How do I fix the 'File too large' error on Kick Creator Dashboard?",
    answer:
      "Switch to the sample or drop your offending GIF directly into this workspace, check the live red/green 1 MB gauge, and gradually lower Color Palette from 256 toward 64 or reduce Frame Keep Rate until the gauge flips green before downloading.",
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
            "Exact 500x500 PNG and animated GIF output",
            "Auto-trim invisible transparent padding",
            "Live 1 MB Kick file-size compliance meter",
            "Inline Kick dark-mode chat and sub-badge simulator",
          ],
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
          borders, squeeze multi-frame GIF animations into budget, and double-check legibility in
          a simulated Kick dark chat box before uploading.
        </p>
      </div>

      <KickEmoteStudio />

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              Kick Emote &amp; Subscriber Badge Specification Table (2026)
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#223222]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#131a14] text-[#8bff61]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Asset Slot</th>
                    <th className="px-4 py-2.5 font-semibold">Dimensions</th>
                    <th className="px-4 py-2.5 font-semibold">Format</th>
                    <th className="px-4 py-2.5 font-semibold">Max Weight</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d2b1d] bg-[#0f1310] text-[#cbd5e1]">
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Static Channel Emote</td>
                    <td className="px-4 py-2.5 font-mono">500×500 px</td>
                    <td className="px-4 py-2.5">PNG (Transparent)</td>
                    <td className="px-4 py-2.5 font-mono">1 MB</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Animated Channel Emote</td>
                    <td className="px-4 py-2.5 font-mono">500×500 px</td>
                    <td className="px-4 py-2.5">GIF (Looping)</td>
                    <td className="px-4 py-2.5 font-mono">1 MB</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Subscriber Loyalty Badge</td>
                    <td className="px-4 py-2.5 font-mono">500×500 px square</td>
                    <td className="px-4 py-2.5">PNG (Transparent)</td>
                    <td className="px-4 py-2.5 font-mono">1 MB</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2.5 font-medium text-white">Chat Display Scale</td>
                    <td className="px-4 py-2.5 font-mono">28–32 px tall</td>
                    <td className="px-4 py-2.5">Auto-scaled by Kick</td>
                    <td className="px-4 py-2.5 font-mono">—</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              How to Upload Emotes in Kick Creator Dashboard
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#b2c0b3]">
              <li>Sign into Kick and open <strong className="text-white">Creator Dashboard → Community → Emotes</strong>.</li>
              <li>Set your permanent channel prefix first (for example <code className="rounded bg-[#1a221b] px-1.5 py-0.5 font-mono text-xs text-[#8bff61]">kpx</code>) so viewers trigger emotes intentionally rather than mid-sentence.</li>
              <li>Select an open static or animated slot and pick the <code className="font-mono text-xs">_kick_500x500</code> file exported above.</li>
              <li>Enter a concise, capitalized suffix name (e.g., <code className="font-mono text-xs">Hype</code>), confirm transparent edges against Kick&apos;s dark chat background, and submit for approval.</li>
            </ol>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Fixing Blurry Scaling &amp; Oversized Animated GIFs
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#b2c0b3]">
              Unlike Twitch&apos;s legacy 112px manual boxes, Kick ingests 500×500 GIFs directly,
              which means uncompressed 30 FPS screen recordings blow straight past 1 MB. Dropping
              animation cadence to 65–75% of source frames keeps energetic bounce timing intact
              while halving byte weight. For illustrated text emotes, keep words to three or four
              chunky characters and check the chat legibility alert before exporting.
            </p>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Kick Emote FAQs</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border border-[#223222] bg-[#101411] p-4"
              >
                <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-[#53fc18] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-[#a6b5a7]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
