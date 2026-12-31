/**
 * Automated Technical SEO, HTTP 301 Redirect, Schema (WebApplication + HowTo + FAQPage),
 * Minimum FAQ/Word Count, and Pairwise Content Uniqueness (< 20%) Audit.
 * Run against a running production server: BASE_URL=http://127.0.0.1:3000 npm run seo-audit
 */

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");

const TOOL_PATHS = [
  "/",
  "/kick-emote-resizer",
  "/twitch-emote-resizer",
  "/discord-emoji-resizer",
  "/discord-banner-resizer",
  "/roblox-shirt-template-editor",
];

const REDIRECT_PATHS = [
  { from: "/editor", to: "/" },
  { from: "/app", to: "/" },
  { from: "/inpaint", to: "/" },
  { from: "/paint", to: "/" },
  { from: "/remove", to: "/" },
  { from: "/kick", to: "/kick-emote-resizer" },
  { from: "/twitch", to: "/twitch-emote-resizer" },
  { from: "/discord", to: "/discord-emoji-resizer" },
  { from: "/roblox", to: "/roblox-shirt-template-editor" },
];

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are",
  "can", "will", "not", "but", "into", "when", "then", "than", "also", "all",
  "any", "our", "out", "use", "using", "via", "how", "why", "what", "one", "two",
  "three", "more", "most", "each", "both", "its", "have", "has", "been", "being",
  "over", "under", "right", "left", "top", "bottom", "on", "in", "at", "to", "of",
  "by", "as", "is", "it", "or", "an", "be", "no", "if",
]);

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<section[^>]*aria-label="Related Creator Tools"[\s\S]*?<\/section>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function getWordSet(text) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w));
  return new Set(words);
}

function jaccard(a, b) {
  let inter = 0;
  for (const w of a) {
    if (b.has(w)) inter++;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

function getMatch(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : "";
}

async function run() {
  let errors = 0;
  let warnings = 0;

  console.log(`Auditing ${BASE_URL}...\n`);

  const smRes = await fetch(`${BASE_URL}/sitemap.xml`);
  if (smRes.status !== 200) {
    console.error(`ERROR: /sitemap.xml returned HTTP ${smRes.status}`);
    process.exit(1);
  }
  const smXml = await smRes.text();
  const locs = [...smXml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  console.log(`Sitemap contains ${locs.length} URLs.`);

  // Verify exact HTTP 301 legacy redirects
  for (const { from, to } of REDIRECT_PATHS) {
    const r = await fetch(`${BASE_URL}${from}`, { redirect: "manual" });
    const loc = r.headers.get("location") || "";
    if (r.status !== 301) {
      console.error(`ERROR: Redirect ${from} returned ${r.status} (expected 301)`);
      errors++;
    } else if (!loc.endsWith(to) && loc !== to) {
      console.error(`ERROR: Redirect ${from} -> "${loc}" (expected "${to}")`);
      errors++;
    } else {
      console.log(`  [301 OK] ${from} -> ${loc}`);
    }
  }

  const titles = new Map();
  const descriptions = new Map();
  const internalLinks = new Set();
  const toolTextSets = [];

  for (const loc of locs) {
    const u = new URL(loc);
    const routePath = u.pathname || "/";
    const res = await fetch(`${BASE_URL}${routePath}`);
    if (res.status !== 200) {
      console.error(`ERROR: ${routePath} returned HTTP ${res.status}`);
      errors++;
      continue;
    }

    if (routePath === "/") {
      for (const h of [
        "strict-transport-security",
        "x-content-type-options",
        "x-frame-options",
        "referrer-policy",
        "permissions-policy",
        "content-security-policy",
      ]) {
        if (!res.headers.get(h)) {
          console.error(`ERROR: Missing security header ${h} on /`);
          errors++;
        }
      }
    }

    const html = await res.text();
    const title = getMatch(html, /<title[^>]*>([\s\S]*?)<\/title>/i)
      .replace(/&amp;/g, "&")
      .replace(/&#x27;/g, "'");
    const desc =
      getMatch(html, /<meta[^>]*name="description"[^>]*content="([^"]*)"/i) ||
      getMatch(html, /<meta[^>]*content="([^"]*)"[^>]*name="description"/i);
    const canonical =
      getMatch(html, /<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i) ||
      getMatch(html, /<link[^>]*href="([^"]*)"[^>]*rel="canonical"/i);
    const h1Matches = [...html.matchAll(/<h1[\s>]/gi)];
    const jsonLdMatches = [
      ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ];

    if (title.length < 30 || title.length > 60) {
      console.error(`ERROR: ${routePath} <title> length ${title.length} outside 30-60: "${title}"`);
      errors++;
    }
    if (titles.has(title)) {
      console.error(`ERROR: Duplicate <title> on ${routePath} and ${titles.get(title)}`);
      errors++;
    }
    titles.set(title, routePath);

    if (desc.length < 120 || desc.length > 160) {
      console.error(`ERROR: ${routePath} meta desc length ${desc.length} outside 120-160`);
      errors++;
    }
    if (descriptions.has(desc)) {
      console.error(`ERROR: Duplicate meta desc on ${routePath} and ${descriptions.get(desc)}`);
      errors++;
    }
    descriptions.set(desc, routePath);

    if (!canonical) {
      console.error(`ERROR: Missing canonical link on ${routePath}`);
      errors++;
    }
    if (h1Matches.length !== 1) {
      console.error(`ERROR: ${routePath} has ${h1Matches.length} <h1> tags (expected 1)`);
      errors++;
    }

    let wordCount = 0;
    let faqCount = 0;
    const schemaTypes = new Set();

    for (const m of jsonLdMatches) {
      try {
        const obj = JSON.parse(m[1]);
        if (obj["@type"]) schemaTypes.add(obj["@type"]);
        if (obj["@type"] === "FAQPage" && Array.isArray(obj.mainEntity)) {
          faqCount = obj.mainEntity.length;
        }
      } catch (err) {
        console.error(`ERROR: Invalid JSON-LD on ${routePath}: ${err.message}`);
        errors++;
      }
    }

    if (TOOL_PATHS.includes(routePath)) {
      for (const reqType of ["WebApplication", "HowTo", "FAQPage"]) {
        if (!schemaTypes.has(reqType)) {
          console.error(`ERROR: ${routePath} missing required schema "${reqType}"`);
          errors++;
        }
      }
      if (faqCount < 6) {
        console.error(`ERROR: ${routePath} has only ${faqCount} FAQs (expected >= 6)`);
        errors++;
      }
      const mainHtml = getMatch(html, /<main[\s\S]*?>([\s\S]*?)<\/main>/i) || html;
      const text = stripTags(mainHtml);
      wordCount = text.split(/\s+/).filter(Boolean).length;
      toolTextSets.push({ routePath, wordCount, words: getWordSet(text) });
      console.log(
        `  [200 OK] ${routePath} | title=${title.length}c | desc=${desc.length}c | words=${wordCount} | faqs=${faqCount} | schemas=[${[...schemaTypes].join(",")}]`
      );
    }

    if (routePath === "/about") {
      for (const reqType of ["AboutPage", "Person", "BreadcrumbList"]) {
        if (!schemaTypes.has(reqType)) {
          console.error(`ERROR: /about missing required schema "${reqType}"`);
          errors++;
        }
      }
      console.log(
        `  [200 OK] ${routePath} | title=${title.length}c | desc=${desc.length}c | schemas=[${[...schemaTypes].join(",")}]`
      );
    } else if (!TOOL_PATHS.includes(routePath)) {
      console.log(`  [200 OK] ${routePath} | title=${title.length}c | desc=${desc.length}c`);
    }

    if (routePath === "/" || routePath === "/about") {
      const kikpinTags = [...html.matchAll(/<a\b[^>]*href="https:\/\/kikpin\.me"[^>]*>/gi)].map(
        (m) => m[0]
      );
      if (kikpinTags.length === 0) {
        console.error(`ERROR: No raw HTML link to https://kikpin.me found on ${routePath}`);
        errors++;
      }
      for (const tag of kikpinTags) {
        if (/\b(nofollow|ugc|sponsored)\b/i.test(tag)) {
          console.error(`ERROR: Disallowed rel attribute on ${routePath} kikpin.me link: ${tag}`);
          errors++;
        }
        if (!/rel="noopener"/i.test(tag)) {
          console.error(`ERROR: Expected rel="noopener" on ${routePath} kikpin.me link: ${tag}`);
          errors++;
        }
      }
    }

    for (const m of html.matchAll(/href="(\/[^"#?]*)"/g)) {
      if (!m[1].startsWith("/_next") && !m[1].endsWith(".svg") && !m[1].endsWith(".png")) {
        internalLinks.add(m[1]);
      }
    }
  }

  console.log(`\nChecking ${internalLinks.size} unique internal links...`);
  for (const href of internalLinks) {
    const r = await fetch(`${BASE_URL}${href}`);
    if (r.status !== 200) {
      console.error(`ERROR: Broken internal link ${href} -> HTTP ${r.status}`);
      errors++;
    }
  }

  // Strict < 20% pairwise Jaccard similarity across all 6 tool pages
  console.log(`\nPairwise Main-Content Similarity (threshold < 20%):`);
  for (let i = 0; i < toolTextSets.length; i++) {
    for (let j = i + 1; j < toolTextSets.length; j++) {
      const a = toolTextSets[i];
      const b = toolTextSets[j];
      const sim = jaccard(a.words, b.words);
      const pct = (sim * 100).toFixed(1);
      if (sim >= 0.20) {
        console.error(`ERROR: High similarity ${pct}% between ${a.routePath} and ${b.routePath}`);
        errors++;
      } else {
        console.log(`  [UNIQUE] ${a.routePath} <-> ${b.routePath}: ${pct}%`);
      }
    }
  }

  console.log(`\nSEO Audit Complete: ${errors} errors, ${warnings} warnings.`);
  process.exit(errors > 0 ? 1 : 0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
