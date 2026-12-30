import Link from "next/link";
import { buildPageMetadata } from "@/lib/seo-meta";
import {
  buildFaqSchema,
  buildOrganizationSchema,
  buildWebAppSchema,
  buildWebsiteSchema,
  type FaqItem,
} from "@/lib/json-ld";
import { JsonLdScript } from "@/components/JsonLdScript";
import { InpainterStudio } from "@/components/tools/InpainterStudio";
import { TOOL_ROUTES } from "@/lib/site-config";

const TITLE = "Free Online Inpainting Tool — Remove Objects Privately";
const DESCRIPTION =
  "Remove objects, text, wires, and blemishes directly in your browser. Zero uploads, Telea fast-marching worker, and instant before/after split preview.";

export const metadata = buildPageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/",
});

const FAQS: FaqItem[] = [
  {
    question: "How does this free online inpainting tool work without uploading photos?",
    answer:
      "Your image is decoded inside an HTML5 Canvas element in RAM. When you click Run Inpaint, a copy of the pixel array and your brushed mask are handed to a dedicated Web Worker executing a Fast-Marching algorithm. Nothing ever hits a remote server or database.",
  },
  {
    question: "Can I erase watermarks, date stamps, or power lines cleanly?",
    answer:
      "Yes. Narrow items such as utility cables, camera date stamps, floating logos, dust spots, and small foreground debris reconstruct cleanly when painted with a snug brush and 2px edge expansion so surrounding sky, sand, or asphalt fills smoothly across the gap.",
  },
  {
    question: "Why should I leave a small halo margin around the object I mask?",
    answer:
      "JPEG compression and cast shadows bleed faint tint several pixels beyond an object's outline. Increasing Edge Halo Expansion by 2–4px guarantees the algorithm samples clean background texture rather than pulling colored rim residue back inside the filled hole.",
  },
  {
    question: "What image resolution is recommended for fast browser reconstruction?",
    answer:
      "The canvas automatically scales working previews to a maximum edge of 960 pixels so most masks finish in under a second on laptops and mid-range phones while keeping crisp visual fidelity for social media, thumbnails, and quick photo cleanup.",
  },
  {
    question: "Does this editor replace full generative AI outpainting models?",
    answer:
      "No. Telea Fast-Marching excels at deleting unwanted subjects over continuous textures like grass, pavement, walls, beaches, or studio backdrops without hallucinating weird artifacts. It cannot invent complex missing human faces or brand-new objects from text prompts.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
      <JsonLdScript data={buildWebsiteSchema()} />
      <JsonLdScript data={buildOrganizationSchema()} />
      <JsonLdScript
        data={buildWebAppSchema({
          name: "Inpainter — Free Browser Image Inpainter",
          path: "/",
          description: DESCRIPTION,
          featureList: [
            "Telea Fast-Marching Web Worker engine",
            "Mask brush, eraser, undo/redo history, zoom and pan",
            "Draggable before and after split comparison slider",
            "PNG, WebP, and JPG local export with zero server upload",
          ],
        })}
      />
      <JsonLdScript data={buildFaqSchema(FAQS)} />

      {/* Header */}
      <div className="mb-5 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Free Online Inpainting Tool &amp; Object Eraser
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#a1a9ba]">
            Brush away distracting objects, date stamps, cables, or photobombers right inside
            your browser tab using a non-blocking Fast-Marching Web Worker. Private photos stay
            on your hardware.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs text-[#98a2b3]">
          <span className="rounded border border-[#2a2f3e] bg-[#14171f] px-2.5 py-1 font-mono">
            Ctrl+Z Undo
          </span>
          <span className="rounded border border-[#2a2f3e] bg-[#14171f] px-2.5 py-1 font-mono">
            [ / ] Brush Size
          </span>
        </div>
      </div>

      {/* Hero Interactive Workspace */}
      <InpainterStudio />

      {/* Compact Tool Suite Switcher */}
      <section className="mt-10">
        <h2 className="text-lg font-semibold text-white">Specialized Creator Canvas Workspaces</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {TOOL_ROUTES.slice(1).map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="group rounded-lg border border-[#232734] bg-[#111319] p-4 transition-colors hover:border-[#3c4358] hover:bg-[#161922]"
            >
              <div className="flex items-center justify-between">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: t.accent }}
                />
                <span className="font-mono text-[10px] text-[#8d96a8]">{t.badge}</span>
              </div>
              <p className="mt-2.5 text-sm font-medium text-white group-hover:underline">
                {t.label}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#8d96a8]">{t.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Unique Inpainting Technical Guide */}
      <div className="mt-12 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <article className="space-y-8 lg:col-span-7">
          <section>
            <h2 className="text-xl font-semibold text-white">
              How Browser-Local Fast-Marching Reconstruction Works
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#b2bac9]">
              Instead of sending personal snapshots to a cloud GPU queue, this inpainter executes
              a Telea-inspired Fast-Marching Method (FMM) written in TypeScript inside a background
              Web Worker. Starting from the outermost ring of unmasked pixels touching your red
              brush stroke, the engine solves a local Eikonal distance ordering and advances inward
              pixel by pixel until the masked cavity disappears.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#b2bac9]">
              Every reconstructed pixel blends surrounding known samples weighted by geometric
              falloff, boundary contour normal alignment, and local luminance gradient direction
              (isophote propagation). That keeps shorelines, tile seams, and wall gradients
              flowing naturally instead of smearing into flat muddy smears.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white">
              Practical Masking Tips for Cleaner Removal
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm text-[#b2bac9]">
              <li>
                <strong className="text-white">Cover cast shadows together with the subject:</strong>{" "}
                On sunlit concrete or beach sand, painting only the bright red buoy leaves its
                dark oval shadow behind. Sweep one loose stroke across both silhouette and shadow.
              </li>
              <li>
                <strong className="text-white">Work in two narrow passes for stubborn clutter:</strong>{" "}
                Removing a wide object sitting across a horizon works far cleaner if you erase the
                sky half first, hit Run Inpaint, then clear the ground half so each pass borrows
                from matching tone.
              </li>
              <li>
                <strong className="text-white">Raise Telea Radius to 7–9px for textured grit:</strong>{" "}
                Larger sampling neighborhoods gather broader grain variance across pebbles, grass
                blades, or brick mortar while keeping small blemishes crisp at radius 3–4px.
              </li>
              <li>
                <strong className="text-white">Inspect using the split slider before saving:</strong>{" "}
                Drag the crimson divider left and right after every run to verify no stray color
                bleed leaked into adjacent subjects before exporting PNG, WebP, or JPG.
              </li>
            </ul>
          </section>
        </article>

        <aside className="space-y-4 lg:col-span-5">
          <h2 className="text-xl font-semibold text-white">Inpainting Questions &amp; Answers</h2>
          <div className="space-y-3">
            {FAQS.map((faq) => (
              <details
                key={faq.question}
                className="group rounded-lg border border-[#232734] bg-[#111319] p-4"
              >
                <summary className="cursor-pointer list-none text-sm font-medium text-white flex justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-[#8d96a8] group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2.5 text-xs leading-relaxed text-[#a1a9ba]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
