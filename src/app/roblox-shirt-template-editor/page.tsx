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
import { RobloxShirtStudioLoader } from "@/components/tools/RobloxShirtStudioLoader";
import { RelatedTools } from "@/components/RelatedTools";
import { ROBLOX_UV_RECTS } from "@/lib/roblox-uv";

const TITLE = "Roblox Shirt Maker & 585×559 Template Editor (3D Preview)";
const DESCRIPTION =
  "Design classic Roblox shirts and pants with our free 585×559 template editor. Place logos, anchor-resize corners, inspect in 3D, and export PNG.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/roblox-shirt-template-editor",
});

const STEPS: HowToStep[] = [
  {
    name: "Choose Classic Shirt or Classic Pants (585×559)",
    text: "Toggle between Classic Shirt and Classic Pants in the top-right bar. Both garments share the exact 585×559 UV sheet with 18 mapped rectangles and transparent dead space.",
  },
  {
    name: "Pick a starter outfit preset or fill body panels",
    text: "Start instantly from Hoodie, Varsity, Jersey, Camo, Flannel, or Blank in the Design tab, then recolor All, Torso/Hips, or Sleeves/Legs using solid hues, stripes, gradients, or camo.",
  },
  {
    name: "Add draggable logos, decals, or custom team text",
    text: "Click Add Logo / Decal (or open the Layers tab for text), then switch to Move/Resize to drag layers smoothly, pull corner handles to resize, and spin the blue top knob to rotate.",
  },
  {
    name: "Shape necklines, sleeves, and inspect in 3D",
    text: "Open Cutouts to carve transparent Short Sleeve, Tank, Crew Neck, or V-Neck openings, toggle Fabric Fold Shading, and spin the 3D R6 mannequin 360° across skin tones to check seams.",
  },
  {
    name: "Export clean 585×559 PNG and upload to Creator Hub",
    text: "Confirm the Pre-Flight Check reads 585×559 OK and 0 Dead Space Pixels, click Download Transparent 585×559 PNG (guides auto-excluded), and upload under Avatar Items → Classics.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "What size is the official Roblox classic shirt template transparent PNG?",
    answer:
      "Both classic shirts and classic pants require an exact 585×559 pixel PNG with transparent dead space outside the 18 UV islands. Even a single-pixel mismatch such as 586×559 causes Roblox's 'Did you use the template?' or 'Template dimensions invalid' rejection during upload.",
  },
  {
    question: "Why does the Right Arm sit on the left half of the 585×559 template?",
    answer:
      "Roblox unwraps classic clothing as if the blocky avatar is standing facing toward you. That places the character's right arm (or right leg for pants) on the left side of the flat UV sheet, and the left arm on the right side.",
  },
  {
    question: "How do I make transparent short sleeves, tank tops, or V-necks on Roblox?",
    answer:
      "Open the Cutouts tab above and click Short Sleeve, Tank, Crew Neck, or V-Neck. Those tools clear garment pixels completely to alpha zero so Roblox automatically renders your avatar's base skin tone (or underlying pants) smoothly beneath.",
  },
  {
    question: "Do exported PNG files accidentally include the UV guide lines or labels?",
    answer:
      "No. Guide lines, face labels, and selection handles live strictly on the display layer canvas. The Download Transparent 585×559 PNG button exports solely the clipped composite texture canvas—zero guide marks ever leak onto your Roblox character.",
  },
  {
    question: "What is the difference between a Classic Shirt, Classic Pants, and a Classic T-Shirt?",
    answer:
      "Classic Shirts wrap the torso and both arms, while Classic Pants wrap the waist/hips and both legs—both use the 585×559 UV map. A Classic T-Shirt is a single square image (commonly 512×512 PNG) slapped purely over the front chest panel.",
  },
  {
    question: "Does this 585×559 template work on both R6 and R15 blocky avatars?",
    answer:
      "Yes. Classic shirts and pants share the identical 585×559 template across both R6 and R15 blocky rigs. On R15 avatars, each long sleeve rectangle divides across upper arm, lower arm, and hand joints, so inspect wrist cuffs and mid-torso stripes on the 3D mannequin first.",
  },
  {
    question: "Why does Roblox reject my shirt upload after I pay the Robux fee?",
    answer:
      "Moderation flags real-world brand trademarks, copyrighted anime/movie characters, QR codes, personal contact details, or inappropriate artwork—and upload fees are non-refundable. Always design original text, stripes, and badges and test seams in 3D before submitting.",
  },
  {
    question: "How much does uploading classic clothing cost on Roblox Creator Hub?",
    answer:
      "Roblox adjusts classic clothing submission fees periodically (historically 10 Robux and listed at higher rates such as 80 Robux on recent 2026 Creator Hub guides). Always confirm the exact fee shown inside create.roblox.com before clicking Upload, and preview free right here first.",
  },
];

export default function RobloxShirtPage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Roblox Shirt Maker & 585×559 Template Editor",
          path: "/roblox-shirt-template-editor",
          description: DESCRIPTION,
          featureList: [
            "Official 585x559 Classic Shirt and Pants UV canvas",
            "Ready-made Hoodie, Varsity, Jersey, Camo, and Flannel presets",
            "Opposite-corner-anchored resize handles, Lock Aspect Ratio, and 15° rotation snap",
            "Selected Layer Control Bar with Scale, Rotation, Opacity, and Torso/Sleeve quick presets",
            "On-demand 3D R6 mannequin preview via lazy-loaded Three.js",
            "Locked dead-space clipping and Creator Hub upload validator",
          ],
        })}
      />
      <JsonLdScript
        data={buildHowToSchema({
          name: "How to Make a Transparent 585×559 Roblox Shirt & Check It in 3D",
          description:
            "Design classic Roblox shirts and pants with presets, draggable decals, text layers, cutouts, and a live 3D R6 avatar before uploading.",
          path: "/roblox-shirt-template-editor",
          steps: STEPS,
          totalTime: "PT5M",
        })}
      />
      <JsonLdScript
        data={buildBreadcrumbSchema([
          { name: "Studio", path: "/" },
          { name: "Roblox Shirt Maker", path: "/roblox-shirt-template-editor" },
        ])}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-[#b4a3ab]">
        <Link href="/" className="hover:text-white">Inpainter Studio</Link>
        <span>/</span>
        <span className="text-[#fda4af]">Roblox Shirt Maker</span>
      </nav>

      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Free Roblox Shirt Maker &amp; Template Editor
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#c4b1b9]">
          Design classic Roblox shirts and pants with starter outfits, part patterns, anchored
          corner resizing, precision layer controls, neck/sleeve cutouts, and an on-demand 3D R6
          mannequin preview. Exports an exact 585×559 transparent PNG.
        </p>
      </div>

      <RobloxShirtStudioLoader />

      <div className="mt-14 space-y-12">
        {/* Spec & UV Layout Table */}
        <section>
          <h2 className="text-xl font-semibold text-white">
            Roblox Classic Shirt &amp; Pants 585×559 UV Coordinates Cheat Sheet
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#b4a3ab]">
            The official Classic Clothing canvas measures exactly <span className="font-mono text-white">585×559 px</span> (45:43 ratio).
            Every rectangle below maps onto one face of the avatar&apos;s torso or limbs; dead-space
            gutters between rectangles stay locked transparent.
          </p>
          <div className="mt-4 max-h-[360px] overflow-y-auto rounded-lg border border-[#36222a]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#1a1317] text-[#fda4af]">
                <tr>
                  <th className="px-4 py-2 font-semibold">Shirt / Pants UV Face</th>
                  <th className="px-4 py-2 font-semibold">Top-Left (x, y)</th>
                  <th className="px-4 py-2 font-semibold">Panel Size</th>
                  <th className="px-4 py-2 font-semibold">Body Mapping</th>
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
                    <td className="px-4 py-1.5 text-[#b4a3ab]">
                      {r.group === "torso" ? "Core body" : r.group === "rightLimb" ? "Avatar right side (left on sheet)" : "Avatar left side (right on sheet)"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Make &amp; Upload a Roblox Shirt Online (5 Steps)
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, i) => (
                  <li
                    key={step.name}
                    id={`step-${i + 1}`}
                    className="rounded-lg border border-[#36222a] bg-[#140f12] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f43f5e]/20 font-mono text-xs font-bold text-[#fda4af]">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{step.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#c4b1b9]">{step.text}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Fixing &ldquo;Did You Use the Template?&rdquo; &amp; Seam Errors
              </h2>
              <div className="mt-3 space-y-3 text-sm text-[#c4b1b9]">
                <p>
                  <strong className="text-white">Exact 585×559 dimension lock:</strong> Exporting
                  through generic screenshot tools or phone galleries frequently rescales the image
                  to 584×558 or 1170×1118. Roblox rejects anything other than 585×559 PNG outright.
                  Our exporter reads directly from a locked 585×559 RGBA canvas buffer every time.
                </p>
                <p>
                  <strong className="text-white">Wrapping stripes cleanly around shoulders &amp; sleeves:</strong>{" "}
                  Use Mirror right → left limb when painting sleeve bands so both sides match
                  symmetrically, then pause Auto-Rotate on the 3D R6 viewer and drag to inspect both
                  back seams and armpit edges before uploading.
                </p>
                <p>
                  <strong className="text-white">Keeping hands &amp; waist clean:</strong> Hand caps
                  live at <span className="font-mono text-white">(217,485)</span> and{" "}
                  <span className="font-mono text-white">(308,485)</span>. Erasing those 64×64
                  squares leaves avatar skin exposed naturally instead of turning knuckles into
                  solid hoodie fabric.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Roblox Clothing FAQs</h2>
            <div className="space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-lg border border-[#36222a] bg-[#140f12] p-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                    <span>{faq.question}</span>
                    <span className="text-[#f43f5e] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#c4b1b9]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <RelatedTools currentHref="/roblox-shirt-template-editor" />
    </div>
  );
}
