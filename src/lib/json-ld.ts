import { SITE_NAME, SITE_URL } from "./site-config";

export type FaqItem = {
  question: string;
  answer: string;
};

export type HowToStep = {
  name: string;
  text: string;
};

export function buildWebsiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    description:
      "Free browser-local image inpainter, object eraser, and creator canvas utilities for Kick, Twitch, Discord, and Roblox. Zero server uploads.",
    inLanguage: "en",
  };
}

export function buildOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/icon.svg`,
    sameAs: ["https://inpainter.vercel.app"],
  };
}

export function buildWebAppSchema(opts: {
  name: string;
  path: string;
  description: string;
  featureList: string[];
}) {
  const url = opts.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${opts.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: opts.name,
    url,
    applicationCategory: "DesignApplication",
    operatingSystem: "Any (Web Browser)",
    browserRequirements: "Requires JavaScript and HTML5 Canvas",
    description: opts.description,
    featureList: opts.featureList,
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    isAccessibleForFree: true,
  };
}

export function buildHowToSchema(opts: {
  name: string;
  description: string;
  path: string;
  steps: HowToStep[];
  totalTime?: string;
}) {
  const url = opts.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${opts.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: opts.name,
    description: opts.description,
    totalTime: opts.totalTime ?? "PT2M",
    url,
    step: opts.steps.map((step, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: step.name,
      text: step.text,
      url: `${url}#step-${i + 1}`,
    })),
  };
}

export function buildBreadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${item.path}`,
    })),
  };
}

export function buildFaqSchema(faqs: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function buildAboutPageSchema(opts: {
  name: string;
  description: string;
  path: string;
}) {
  const url = opts.path === "/" ? `${SITE_URL}/` : `${SITE_URL}${opts.path}`;
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: opts.name,
    description: opts.description,
    url,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_URL}/`,
    },
    about: {
      "@type": "Person",
      name: "Ahmad Faraz",
      url,
    },
  };
}

export function buildPersonSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Ahmad Faraz",
    jobTitle: "Independent Web Developer & Technical SEO Builder",
    description:
      "Independent web developer building fast, privacy-first, 100% client-side browser utilities for gamers, streamers, and digital creators.",
    url: `${SITE_URL}/about`,
    sameAs: ["https://www.linkedin.com/in/ahmadfaraz-ai", "https://kikpin.me"],
    knowsAbout: [
      "Web Development",
      "Next.js",
      "HTML5 Canvas",
      "Technical SEO",
      "Creator Tools",
    ],
  };
}
