import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : "'wasm-unsafe-eval'"} blob:`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "connect-src 'self' blob: data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "Content-Security-Policy",
            value: cspDirectives,
          },
        ],
      },
    ];
  },
  async redirects() {
    // Wayback CDX returned 503 Temporarily Offline during build-time check (Dec 2026).
    // External backlinks confirmed via search index target root "/".
    // These exact HTTP 301 aliases protect common legacy paths from returning 404.
    return [
      { source: "/editor", destination: "/", statusCode: 301 },
      { source: "/app", destination: "/", statusCode: 301 },
      { source: "/inpaint", destination: "/", statusCode: 301 },
      { source: "/paint", destination: "/", statusCode: 301 },
      { source: "/remove", destination: "/", statusCode: 301 },
      { source: "/object-remover", destination: "/", statusCode: 301 },
      { source: "/kick", destination: "/kick-emote-resizer", statusCode: 301 },
      { source: "/twitch", destination: "/twitch-emote-resizer", statusCode: 301 },
      { source: "/discord", destination: "/discord-emoji-resizer", statusCode: 301 },
      { source: "/roblox", destination: "/roblox-shirt-template-editor", statusCode: 301 },
    ];
  },
};

export default nextConfig;
