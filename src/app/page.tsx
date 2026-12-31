import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildFaqSchema,
  buildHowToSchema,
  buildOrganizationSchema,
  buildWebAppSchema,
  buildWebsiteSchema,
  type FaqItem,
  type HowToStep,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { InpainterStudioLoader } from "@/components/tools/InpainterStudioLoader";
import { RelatedTools } from "@/components/RelatedTools";
import { CreatorStrip } from "@/components/CreatorStrip";

const TITLE = "Magic Eraser & Object Remover — Free Online Image Inpainter";
const DESCRIPTION =
  "Free browser magic eraser and object remover to clean photos with zero uploads. Paint a mask, run the local worker inpainter, and save PNG or WebP.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/",
});

const STEPS: HowToStep[] = [
  {
    name: "Drop or pick your photo locally",
    text: "Click Upload Photo, drag a PNG/JPG/WebP file straight onto the canvas stage, or tap Load Sample Image to test on our coastal red-buoy demonstration photograph.",
  },
  {
    name: "Size the floating brush ring precisely",
    text: "Slide Brush Size (or tap the [ and ] keyboard keys) so the live circular cursor ring fits slightly wider than the distraction, cable, timestamp, or sensor dust mark.",
  },
  {
    name: "Paint the unwanted object and its shadow",
    text: "Sweep smooth strokes directly across both the item silhouette and any cast shadow hitting sand, grass, or pavement. Toggle Erase to refine borders cleanly.",
  },
  {
    name: "Tune radius and run the Web Worker",
    text: "Leave Edge Halo Expansion at 2–3px to hide JPEG fringes, adjust Telea Sampling Radius between 3px and 8px, and press Run Inpaint to reconstruct masked pixels off the main thread.",
  },
  {
    name: "Compare before/after and export locally",
    text: "Hold the Before button or drag the crimson split divider to audit seam blending, hit Ctrl+Z/Ctrl+Y if experimenting across two passes, and save lossless PNG, WebP, or JPG.",
  },
];

const FAQS: FaqItem[] = [
  {
    question: "How does this free online inpainting tool work without uploading photos?",
    answer:
      "Every image decodes inside your browser tab using an HTML5 Canvas memory buffer. Pressing Run Inpaint transfers a typed RGBA copy and your painted mask array to an isolated Web Worker executing a Fast-Marching algorithm. No remote GPU server, account login, or cloud bucket ever touches your private snapshot.",
  },
  {
    question: "Can I erase power lines, camera date stamps, logos, or blemishes cleanly?",
    answer:
      "Yes. Thin distractions sitting across relatively consistent surfaces—utility wires crossing blue skies, orange digital date stamps, floating corner bugs, beach litter, and portrait dust spots—reconstruct seamlessly when painted with a snug brush and 2px Edge Halo Expansion so adjacent luminance flows straight through the gap.",
  },
  {
    question: "Why should I mask the cast shadow alongside the unwanted object?",
    answer:
      "Leaving a dark oval shadow floating on bare concrete or wet sand immediately exposes the edit even when the object itself vanishes cleanly. Covering both the item body and its full shadow footprint in a single stroke forces the solver to rebuild one coherent sunlit ground texture underneath.",
  },
  {
    question: "What makes this faster and more private than Cleanup.pictures or MagicEraser?",
    answer:
      "Cloud cleanup tools gate high-resolution exports behind monthly subscriptions, require account sign-ins, and transmit sensitive personal photographs to third-party GPUs. Here there are zero daily caps, zero watermarks, zero network queues, and a GPU-accelerated circular brush cursor ring tracking at 60fps.",
  },
  {
    question: "How should I handle an object crossing a horizon or two contrasting colors?",
    answer:
      "Split the removal into two targeted passes instead of painting one giant blob. Erase the upper sky or wall portion first and click Run Inpaint, then clear the lower ocean, road, or floor portion separately so each pass samples exclusively from matching background tones.",
  },
  {
    question: "When should I raise or lower the Telea Sampling Radius slider?",
    answer:
      "Small 3–4px radii preserve sharp crisp transitions around tiny acne blemishes, hot pixels, and fine lettering on clean backgrounds. Raising the slider toward 7–10px pools wider surrounding grain variance, which disguises repetitive banding across sand, concrete driveways, brick walls, and noisy evening skies.",
  },
  {
    question: "Does browser-local Fast-Marching replace generative AI text-to-image fill?",
    answer:
      "No. Telea Fast-Marching is deterministic pixel reconstruction built strictly for deleting unwanted clutter over continuous backgrounds without hallucinating weird shapes. It cannot invent plausible new human faces, replace clothing styles, or synthesize detailed missing buildings from text prompts.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript data={buildWebsiteSchema()} />
      <JsonLdScript data={buildOrganizationSchema()} />
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Magic Eraser & Object Remover — Free Image Inpainter",
          path: "/",
          description: DESCRIPTION,
          featureList: [
            "Telea Fast-Marching Web Worker engine with Cancel control",
            "GPU-accelerated live circular brush cursor ring",
            "Hold-to-Compare button and draggable split slider",
            "20-step Ctrl+Z / Ctrl+Y undo and redo history",
            "PNG, WebP, and JPG local export with zero server uploads",
          ],
        })}
      />
      <JsonLdScript
        data={buildHowToSchema({
          name: "How to Remove Objects from a Photo Locally in Your Browser",
          description:
            "Step-by-step instructions to erase objects, shadows, wires, and date stamps offline using the Fast-Marching Web Worker inpainter.",
          path: "/",
          steps: STEPS,
          totalTime: "PT1M",
        })}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      {/* Header */}
      <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Free Magic Eraser &amp; Image Inpainter
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#a1a9ba]">
            Brush away distracting objects, date stamps, cables, or photobombers right inside your
            browser tab using a non-blocking Fast-Marching Web Worker. Private photos stay on your
            hardware.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-[#98a2b3]">
          <span className="rounded border border-[#2a2f3e] bg-[#14171f] px-2.5 py-1 font-mono">
            Ctrl+Z / Ctrl+Y
          </span>
          <span className="rounded border border-[#2a2f3e] bg-[#14171f] px-2.5 py-1 font-mono">
            [ / ] Brush Size
          </span>
        </div>
      </div>

      {/* Hero Interactive Workspace */}
      <InpainterStudioLoader />

      {/* Deep SEO Guide (800-1200 unique words) */}
      <div className="mt-14 space-y-12">
        {/* 1. Specifications Cheat Sheet */}
        <section>
          <h2 className="text-xl font-semibold text-white">
            Browser Inpainter Technical Specifications &amp; Privacy Profile
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[#a1a9ba]">
            Every reconstruction pass happens strictly inside volatile tab RAM. Compare the
            client-side architecture below against metered cloud object erasers.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-[#262a37]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#151821] text-[#fda4af]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Parameter</th>
                  <th className="px-4 py-2.5 font-semibold">Inpainter Studio (Local)</th>
                  <th className="px-4 py-2.5 font-semibold">Typical Cloud Cleanup App</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202431] bg-[#101218] text-[#cbd5e1]">
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Server Upload / Storage</td>
                  <td className="px-4 py-2.5 text-emerald-300">0 bytes uploaded (100% browser RAM)</td>
                  <td className="px-4 py-2.5">Uploaded to remote GPU queue</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Solver Engine</td>
                  <td className="px-4 py-2.5">Telea Fast-Marching in Web Worker</td>
                  <td className="px-4 py-2.5">Diffusion / LaMa cloud API</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Working Resolution</td>
                  <td className="px-4 py-2.5 font-mono">Up to 960px long edge</td>
                  <td className="px-4 py-2.5">Often capped at 720px on free tier</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Input / Export Formats</td>
                  <td className="px-4 py-2.5">PNG (lossless), WebP (92%), JPG (92%)</td>
                  <td className="px-4 py-2.5">PNG/JPG (HD paywalled)</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">History &amp; Comparison</td>
                  <td className="px-4 py-2.5">20-step Undo/Redo, Hold Before &amp; Split</td>
                  <td className="px-4 py-2.5">Limited undo without login</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-medium text-white">Account / Watermark</td>
                  <td className="px-4 py-2.5 text-emerald-300">No login, no credits, no watermark</td>
                  <td className="px-4 py-2.5">Credits or monthly plan for HD</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Step-by-Step Guide + How It Works */}
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            <section>
              <h2 className="text-xl font-semibold text-white">
                How to Remove Objects from a Photo Free (5 Steps)
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, i) => (
                  <li
                    key={step.name}
                    id={`step-${i + 1}`}
                    className="rounded-lg border border-[#232734] bg-[#111319] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e11d48]/20 font-mono text-xs font-bold text-[#fda4af]">
                        {i + 1}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-white">{step.name}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#a8b2c4]">{step.text}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Inside the Fast-Marching Reconstruction Algorithm
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#b2bac9]">
                When an image contains an unwanted buoy, street cone, dust spot, or camera stamp,
                deleting those pixels leaves an empty cavity. Rather than sending that photo over
                HTTPS to a rented cloud GPU, this workspace runs a TypeScript implementation of
                Alexandru Telea&apos;s Fast-Marching Method (FMM) inside a dedicated background Web
                Worker so your UI cursor, zoom controls, and mobile touch gestures stay smooth at
                60fps.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#b2bac9]">
                The worker seeds a min-heap priority queue with the narrow band of masked pixels
                directly touching clean known neighbors. Marching inward along Eikonal arrival
                distances, each newly filled pixel blends surrounding RGBA samples weighted by
                geometric distance falloff, contour normal alignment, and local image gradient
                (isophote) direction. A tiny deterministic micro-grain term keeps flat sky, wet
                sand, and matte paint from looking artificially plastic after export.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-white">
                Pro Retouching Tips &amp; Common Inpainting Fixes
              </h2>
              <div className="mt-3 space-y-3 text-sm text-[#b2bac9]">
                <p>
                  <strong className="text-white">Fixing colored ghost halos:</strong> JPEG
                  compression rings bleed high-saturation pigment two or three pixels past a bright
                  red or neon logo. Leaving Edge Halo Expansion at <span className="font-mono text-white">2–4px</span> automatically dilates your painted mask slightly outward before marching begins so the rim never smears back inside the fill.
                </p>
                <p>
                  <strong className="text-white">Cleaning straight architectural lines:</strong> If
                  a wire crosses a clean windowsill or beach horizon, switch to Pan &amp; Zoom
                  (200%), narrow your brush tightly to the wire thickness, and erase only the
                  crossing pixels in short segments. Straight edges remain aligned because the
                  isophote weight favors luminance direction matching the clean border.
                </p>
                <p>
                  <strong className="text-white">Second-pass feathering on wide debris:</strong>{" "}
                  Removing a wide trash bin from patterned pavement sometimes leaves slight center
                  softness. After the first pass finishes, paint a smaller loose ellipse right over
                  the center seam with Radius raised to 8px and run a second pass to blend grit
                  smoothly from the updated perimeter.
                </p>
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:col-span-5">
            <h2 className="text-xl font-semibold text-white">Inpainting FAQs</h2>
            <div className="space-y-2.5">
              {FAQS.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-lg border border-[#232734] bg-[#111319] p-4"
                >
                  <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                    <span>{faq.question}</span>
                    <span className="text-[#8d96a8] group-open:rotate-45 transition-transform shrink-0">+</span>
                  </summary>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#a8b2c4]">{faq.answer}</p>
                </details>
              ))}
            </div>
          </aside>
        </div>
      </div>

      <RelatedTools currentHref="/" />
      <CreatorStrip />
    </div>
  );
}
