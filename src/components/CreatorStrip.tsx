import Link from "next/link";

export function CreatorStrip() {
  return (
    <section
      aria-label="About the Creator"
      className="mt-10 rounded-xl border border-[#232734] bg-[#111319] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#3a222b] bg-[#1d1318] font-mono text-sm font-bold text-[#fda4af]"
          >
            AF
          </div>
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-sm font-semibold text-white">Built by Ahmad Faraz</h2>
            <p className="text-xs leading-relaxed text-[#a1a9ba]">
              Inpainter Studio is developed and maintained by Ahmad Faraz, an independent web
              developer building fast, privacy-first Next.js and HTML5 Canvas tools for gamers and
              creators. Also check out my sister project,{" "}
              <a
                href="https://kikpin.me"
                target="_blank"
                rel="noopener"
                className="text-white underline decoration-[#475569] underline-offset-2 transition-colors hover:text-[#fda4af]"
              >
                KikPin
              </a>
              , for fast Pinterest media &amp; creator tools.
            </p>
          </div>
        </div>
        <Link
          href="/about"
          className="inline-flex w-fit shrink-0 items-center rounded-md border border-[#343a4c] bg-[#1a1e28] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[#4b556b] hover:bg-[#232938]"
        >
          Read more about the creator
        </Link>
      </div>
    </section>
  );
}
