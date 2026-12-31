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
import { DiscordBannerStudio } from "@/components/tools/DiscordBannerStudio";
import { RelatedTools } from "@/components/RelatedTools";

const TITLE = "Discord Banner Resizer — 600×240 & 960×540 Safe Zone Crop";
const DESCRIPTION =
  "Crop Discord banner size presets (600×240 Nitro profile, 680×240 global, 960×540 server, 1920×1080 invite) with live avatar and title overlap guides.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/discord-banner-resizer",
});

const STEPS: HowToStep[] = [
  {
    name: "Select your exact Discord banner placement preset",
    text: "Pick Server (960×540), Per-Server Profile (600×240), Global Nitro Profile (680×240), or Invite Splash (1920×1080) from the top-right switcher bar.",
  },
  {
    name: "Drop your wallpaper, art, or animated GIF",
    text: "Upload any PNG, JPG, WebP, or GIF background (or click Load Sample Image to test the cyberpunk esports arena scene).",
  },
  {
    name: "Keep Overlap Safe-Zone Guide switched ON",
    text: "Inspect the translucent circular avatar + status dot cutout (bottom-left), the dark channel header scrim (top 24%), or the centered Invite Card modal overlay.",
  },
  {
    name: "Drag and zoom artwork clear of blocked UI zones",
    text: "Slide Scale/Zoom and drag directly inside the crop box at 60fps so faces, logos, and server titles sit squarely inside unobstructed safe regions.",
  },
  {
    name: "Export crisp PNG/JPG/GIF and apply in Discord",
    text: "Choose PNG for razor-sharp typography or JPG for rich gradients, export locally, and upload under User Settings → Profiles or Server Settings → Overview.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "Should I upload 600×240 or 680×240 for my Discord Nitro profile banner?",
    answer:
      "Discord's Per-Server Profiles guide recommends at least 600×240 pixels (5:2 aspect ratio), while global main-account profile cards accept 680×240 pixels (17:6 ratio) so the top strip fills edge to edge without soft upscaling. Both presets are available above.",
  },
  {
    question: "Which coordinates are covered by the circular Discord profile avatar?",
    answer:
      "On desktop and mobile pop-out cards, your circular profile picture plus the online/idle/DND status ring overlaps the bottom-left quadrant—roughly the leftmost 140 pixels horizontally and bottom half vertically. Push portraits, handles, and emblems right of center.",
  },
  {
    question: "What Server Boost level unlocks Discord server banners and invite splashes?",
    answer:
      "Invite Backgrounds (invite splashes) unlock first at Boost Level 1 (2 boosts). Static Server Banners appear above the channel sidebar at Boost Level 2 (7 boosts), and animated GIF Server Banners require Boost Level 3 (14 boosts). Personal banners need Nitro rather than boosts.",
  },
  {
    question: "Why does Discord put a dark shadow bar across the top of my server banner?",
    answer:
      "Discord paints a vertical translucent black gradient over roughly the top 22%–25% of every server banner so white server names and the dropdown chevron remain readable over bright photography. Keep focal logos inside the dashed rectangle below that header scrim.",
  },
  {
    question: "What is the difference between a Server Banner and an Invite Splash?",
    answer:
      "Your Server Banner sits inside Discord directly above the channel rail for existing members. Your Invite Splash fills the full-screen background behind the join modal when someone clicks your discord.gg invite link externally. Both use a 16:9 ratio.",
  },
  {
    question: "Why does my uploaded Discord banner look blurry or compressed?",
    answer:
      "Uploading images smaller than native dimensions forces Discord to upscale softly, and heavy JPG re-compression smears high-contrast text edges. Export logos as PNG, and consider using the 1920×1080 Invite preset (identical 16:9 ratio) to feed Discord's server banner compressor 2× sharper source detail.",
  },
  {
    question: "Can I crop an animated GIF banner directly inside this safe-zone studio?",
    answer:
      "Yes. Drop any looping animated GIF under 10 MB, verify the moving focal subject avoids the avatar cutout or header scrim, pick Animated GIF output, and export directly in browser memory—zero third-party uploads.",
  },
];

export default function DiscordBannerPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Discord Banner Resizer & Safe Zone Cropper",
          path: "/discord-banner-resizer",
          description: DESCRIPTION,
          featureList: [
            "Server (960x540), Per-Server Profile (600x240), Global Nitro (680x240), and Invite Splash (1920x1080)",
            "GPU-accelerated translate3d drag & zoom cropping",
            "Live circular avatar & status dot overlap cutout",
            "Server header gradient scrim and invite card safe-zone overlays",
            "PNG, JPG, and animated GIF client-side export",
          ],
        })}
      />
      <JsonLdScript
        data={buildHowToSchema({
          name: "How to Crop a Discord Server or Nitro Profile Banner with Safe Zones",
          description:
            "Frame Discord banners accurately so avatars, header gradients, and invite modals never block important logos or faces.",
          path: "/discord-banner-resizer",
          steps: STEPS,
          totalTime: "PT2M",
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
          Discord Banner Resizer &amp; Safe Zone Cropper
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#a6adc4]">
          Stop losing faces behind profile avatars or severing logos underneath channel header
          gradients. Drag and zoom artwork right beneath Discord&apos;s exact overlap masks for
          Server, Nitro Profile (600×240 &amp; 680×240), and Invite Splash banners.
        </p>
      </div>

      <DiscordBannerStudio />

      <div className="mt-14 space-y-12">
        <section>
          <h2 className="text-xl font-semibold text-white">
            Discord Banner Dimensions, Boost Levels &amp; Blocked Safe-Zone Table (2026)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#a6adc4]">
            Each Discord banner slot uses its own aspect ratio, unlock perk, and overlapping UI
            layer. Use this reference table before exporting your final PNG, JPG, or GIF.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#252a42]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151824] text-[#b5beff]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Placement</th>
                  <th className="px-4 py-2.5 font-semibold">Dimensions (Ratio)</th>
                  <th className="px-4 py-2.5 font-semibold">Blocked UI Area</th>
                  <th className="px-4 py-2.5 font-semibold">Unlock Perk</th>
                  <th className="px-4 py-2.5 font-semibold">Max File Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222740] bg-[#10121a] text-[#cbd5e1]">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Server Banner</td>
                  <td className="px-4 py-2.5 font-mono">960×540 (16:9)</td>
                  <td className="px-4 py-2.5">Top ~130px gradient bar</td>
                  <td className="px-4 py-2.5">Boost Lvl 2 (7 boosts) · Lvl 3 GIF</td>
                  <td className="px-4 py-2.5 font-mono">10 MB</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Per-Server Profile</td>
                  <td className="px-4 py-2.5 font-mono">600×240 (5:2)</td>
                  <td className="px-4 py-2.5">Left 140px bottom circle</td>
                  <td className="px-4 py-2.5">Discord Nitro</td>
                  <td className="px-4 py-2.5 font-mono">10 MB</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Global Nitro Profile</td>
                  <td className="px-4 py-2.5 font-mono">680×240 (17:6)</td>
                  <td className="px-4 py-2.5">Left 140px bottom circle</td>
                  <td className="px-4 py-2.5">Discord Nitro</td>
                  <td className="px-4 py-2.5 font-mono">10 MB</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Invite Splash</td>
                  <td className="px-4 py-2.5 font-mono">1920×1080 (16:9)</td>
                  <td className="px-4 py-2.5">Center join modal (~52%)</td>
                  <td className="px-4 py-2.5">Boost Lvl 1 (2 boosts)</td>
                  <td className="px-4 py-2.5 font-mono">10 MB</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Crop &amp; Export a Discord Banner Properly (5 Steps)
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
                Desktop vs. Mobile Discord Framing &amp; Sharpness Tips
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#a6adc4]">
                Mobile profile sheets compress wide 5:2 strips tightly across narrow phone screens,
                causing thin taglines or tiny Twitter handles to disappear immediately. Stick to
                one bold focal subject placed cleanly in the upper-right two-thirds of a Nitro
                banner, leaving dark calm breathing room on the lower-left where the avatar ring
                sits. For Server Banners displayed inside Discord&apos;s desktop sidebar, keep
                artwork rich near the middle third because Discord shrinks vertical height as users
                scroll into channel lists.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#a6adc4]">
                Always pick PNG when exporting crisp geometric wordmarks, neon esports crests, or
                minimal vector gradients. Reserve JPG strictly for dense photographic cityscapes or
                animated GIF loops where 10 MB limits come into play (short subtle gradient drift
                or slow shimmer looks cleaner than full-screen camera shake).
              </p>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Discord Banner FAQs</h2>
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

      <RelatedTools currentHref="/discord-banner-resizer" />
    </div>
  );
}
