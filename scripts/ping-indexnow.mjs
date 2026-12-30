import fs from "node:fs";
import path from "node:path";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://inpainter.vercel.app"
).replace(/\/+$/, "");

const INDEXNOW_KEY = process.env.INDEXNOW_KEY || "";

const ROUTES = [
  "/",
  "/kick-emote-resizer",
  "/twitch-emote-resizer",
  "/discord-emoji-resizer",
  "/discord-banner-resizer",
  "/roblox-shirt-template-editor",
  "/about",
  "/privacy",
  "/terms",
];

async function ping() {
  if (!INDEXNOW_KEY) {
    console.log(
      "INDEXNOW_KEY env var not set. Set INDEXNOW_KEY and place <KEY>.txt in /public before pinging IndexNow."
    );
    console.log(
      "Prepared URL list:",
      ROUTES.map((r) => (r === "/" ? `${SITE_URL}/` : `${SITE_URL}${r}`))
    );
    return;
  }

  const keyFile = path.join(process.cwd(), "public", `${INDEXNOW_KEY}.txt`);
  if (!fs.existsSync(keyFile)) {
    fs.writeFileSync(keyFile, INDEXNOW_KEY);
    console.log(`Created IndexNow key verification file: ${keyFile}`);
  }

  const host = new URL(SITE_URL).host;
  const payload = {
    host,
    key: INDEXNOW_KEY,
    keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
    urlList: ROUTES.map((r) =>
      r === "/" ? `${SITE_URL}/` : `${SITE_URL}${r}`
    ),
  };

  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });

  console.log(`IndexNow response: HTTP ${res.status}`);
  const body = await res.text();
  if (body) console.log(body);
}

ping().catch((err) => {
  console.error(err);
  process.exit(1);
});
