import type { Metadata } from "next";
import { SITE_NAME, SITE_URL } from "./site-config";

export function buildPageMetadata(opts: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const canonicalUrl =
    opts.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${opts.path}`;

  return {
    title: {
      absolute: opts.title,
    },
    description: opts.description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: opts.title,
      description: opts.description,
      url: canonicalUrl,
      locale: "en_US",
      images: [
        {
          url: `${SITE_URL}/og-card.png`,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${opts.title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [`${SITE_URL}/og-card.png`],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-snippet": -1,
        "max-image-preview": "large",
        "max-video-preview": -1,
      },
    },
  };
}
