import type { MetadataRoute } from "next";
import { SITE_URL, TOOL_ROUTES, TRUST_ROUTES } from "@/lib/site-config";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-12-29T00:00:00.000Z");

  const tools: MetadataRoute.Sitemap = TOOL_ROUTES.map((route, idx) => ({
    url: route.href === "/" ? `${SITE_URL}/` : `${SITE_URL}${route.href}`,
    lastModified,
    changeFrequency: idx === 0 ? "weekly" : "monthly",
    priority: idx === 0 ? 1.0 : 0.9,
  }));

  const trust: MetadataRoute.Sitemap = TRUST_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.href}`,
    lastModified,
    changeFrequency: "yearly",
    priority: 0.4,
  }));

  return [...tools, ...trust];
}
