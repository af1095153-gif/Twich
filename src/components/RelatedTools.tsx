import Link from "next/link";
import { TOOL_ROUTES } from "@/lib/site-config";

export function RelatedTools({ currentHref }: { currentHref: string }) {
  const peers = TOOL_ROUTES.filter((t) => t.href !== currentHref);

  return (
    <section aria-label="Related Creator Tools" className="mt-12 border-t border-[#1e222d] pt-8">
      <h2 className="text-lg font-semibold text-white">Related Creator Tools</h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {peers.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="group rounded-lg border border-[#232734] bg-[#111319] p-3.5 transition-colors hover:border-[#3c4358] hover:bg-[#161922]"
          >
            <div className="flex items-center justify-between">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: t.accent }}
              />
              <span className="font-mono text-[10px] text-[#8d96a8]">{t.badge}</span>
            </div>
            <p className="mt-2 text-sm font-medium text-white group-hover:underline">
              {t.label}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
