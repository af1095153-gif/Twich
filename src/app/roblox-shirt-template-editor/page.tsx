import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildBreadcrumbSchema,
  buildFaqSchema,
  buildWebAppSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { RobloxShirtStudio } from "@/components/tools/RobloxShirtStudio";
import { ROBLOX_UV_RECTS } from "@/lib/roblox-uv";

const TITLE = "Roblox Shirt Template Editor — 585x559 PNG & 3D Preview";
const DESCRIPTION =
  "Paint Roblox classic shirts and pants on a locked 585x559 transparent PNG UV map. Inspect every seam on a 3D R6 mannequin before spending Robux.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/roblox-shirt-template-editor",
});

const FAQS: FaqItem[] = [
  {
    question: "What size is the official Roblox classic shirt template transparent PNG?",
    answer:
      "Both classic shirts and classic pants require an exact 585×559 pixel PNG file with transparent dead space outside the 18 UV panels. Even a single-pixel mismatch such as 586×559 triggers Roblox's 'Template dimensions invalid' rejection during upload.",
  },
  {
    question: "Why is the Right Arm located on the left side of the 585×559 UV sheet?",
    answer:
      "Roblox unwraps classic clothing as if the blocky avatar is standing facing toward you. Therefore your character's right arm (or right leg for pants) lands on the left half of the flat template, while the left arm sits on the right half.",
  },
  {
    question: "How do I make transparent short sleeves or a tank top on Roblox?",
    answer:
      "Erase the lower portion of the four 64×128 arm panels (and hand caps) inside this canvas so those pixels export completely transparent. Roblox automatically renders your avatar's base skin tone wherever clothing alpha equals zero.",
  },
  {
    question: "Does this 585×559 template also work on R15 blocky Roblox avatars?",
    answer:
      "Yes. R6 and R15 blocky characters share the identical 585×559 UV map. On R15 rigs, the long sleeve rectangle splits internally across upper arm, lower arm, and hand joints, so inspect wrist cuffs carefully in 3D before finalizing.",
  },
  {
    question: "What is the difference between a Classic Shirt and a Classic T-Shirt?",
    answer:
      "A Classic Shirt wraps around the full torso, shoulders, waist, and both arms using this 585×559 multi-panel UV PNG. A Classic T-Shirt is a square 512×512 decal slapped strictly across the front chest face only.",
  },
];

export default function RobloxShirtPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Roblox 585x559 Classic Shirt & Pants UV Studio",
          path: "/roblox-shirt-template-editor",
          description: DESCRIPTION,
          featureList: [
            "Official 585x559 Classic Shirt and Pants UV canvas",
            "Locked transparent dead-space clipping guard",
            "Symmetry limb mirroring and chest decal stamping",
            "Interactive 3D blocky R6 mannequin preview via lazy Three.js",
            "Pre-flight Roblox Creator Hub upload validator",
          ],
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Roblox Shirt Studio", path: "/roblox-shirt-template-editor" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#b4a3ab]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#fda4af]">Roblox Shirt Template Editor</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Roblox Classic Shirt &amp; Pants 585×559 UV Studio
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#c4b1b9]">
          Paint directly inside the 18 official Roblox UV panels with dead space locked strictly
          transparent. Spin the 3D R6 mannequin beside the canvas to verify sleeve stripes, chest
          logos, and seams before paying the Roblox upload fee.
        </p>
      </div>

      <RobloxShirtStudio />

      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              Exact 585×559 Pixel UV Panel Coordinates
            </h2>
            <p className="mt-2 text-xs text-[#b4a3ab]">
              Every face below is clipped strictly to exact pixel boundaries inside our exporter so
              zero stray ink contaminates the transparent gutters.
            </p>
            <div className="mt-3 max-h-[340px] overflow-y-auto rounded-lg border border-[#36222a]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#1a1317] text-[#fda4af]">
                  <tr>
                    <th className="px-4 py-2 font-semibold">Shirt / Pants Panel</th>
                    <th className="px-4 py-2 font-semibold">Top-Left (x, y)</th>
                    <th className="px-4 py-2 font-semibold">Size (w × h)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#281b21] bg-[#110d10] text-[#e2d4da]">
                  {ROBLOX_UV_RECTS.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-1.5 font-medium text-white">
                        {r.shirtLabel} / {r.pantsLabel}
                      </td>
                      <td className="px-4 py-1.5 font-mono">
                        ({r.x}, {r.y})
                      </td>
                      <td className="px-4 py-1.5 font-mono">
                        {r.w}×{r.h} px
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Submitting Classic Clothing on Roblox Creator Hub
            </h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#c4b1b9]">
              <li>Confirm the Pre-Flight Check displays <strong className="text-emerald-300">585×559 OK</strong> and <strong className="text-emerald-300">0 Dead Space Pixels</strong>, then save your transparent PNG.</li>
              <li>Sign in at <strong className="text-white">create.roblox.com → Creations → Avatar Items</strong>.</li>
              <li>Choose <strong className="text-white">Classic Shirts</strong> or <strong className="text-white">Classic Pants</strong> and attach your exported file.</li>
              <li>Write a compliant item title free of copyrighted brand names, pay the current Robux upload fee shown in Roblox Studio/Creator Hub, and wait briefly for moderation approval.</li>
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Roblox Clothing FAQs</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border border-[#36222a] bg-[#140f12] p-4"
              >
                <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-[#f43f5e] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-[#c4b1b9]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
