export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://inpainter.vercel.app"
).replace(/\/+$/, "");

export const SITE_NAME = "Inpainter Studio";
export const SITE_TAGLINE = "Zero-Upload Browser Image Inpainter & Creator Canvas Studio";

export type ToolNavItem = {
  href: string;
  label: string;
  shortLabel: string;
  accent: string;
  badge: string;
  description: string;
};

export const TOOL_ROUTES: ToolNavItem[] = [
  {
    href: "/",
    label: "Image Inpainter",
    shortLabel: "Inpainter",
    accent: "#e11d48",
    badge: "Eraser",
    description: "Erase objects, wires, text & spots locally via Fast-Marching Web Worker",
  },
  {
    href: "/kick-emote-resizer",
    label: "Kick Emote Resizer",
    shortLabel: "Kick",
    accent: "#53fc18",
    badge: "500×500",
    description: "Static PNG & animated GIF emotes under 1 MB with live Kick chat simulation",
  },
  {
    href: "/twitch-emote-resizer",
    label: "Twitch Emote Resizer",
    shortLabel: "Twitch",
    accent: "#9146ff",
    badge: "112/56/28",
    description: "Lanczos3 & pixel-art emote or sub-badge packs bundled as a ready ZIP",
  },
  {
    href: "/discord-emoji-resizer",
    label: "Discord Emoji Resizer",
    shortLabel: "Emoji",
    accent: "#5865f2",
    badge: "≤256 KB",
    description: "128×128 emoji & 320×320 sticker shrinker with FPS & palette budget controls",
  },
  {
    href: "/discord-banner-resizer",
    label: "Discord Banner Resizer",
    shortLabel: "Banner",
    accent: "#5865f2",
    badge: "Safe Zone",
    description: "960×540 server, 600×240 Nitro profile & 1920×1080 invite overlap studio",
  },
  {
    href: "/roblox-shirt-template-editor",
    label: "Roblox Shirt Studio",
    shortLabel: "Roblox",
    accent: "#f43f5e",
    badge: "585×559",
    description: "Transparent classic shirt & pants UV painter with 3D R6 mannequin preview",
  },
];

export const TRUST_ROUTES = [
  { href: "/about", label: "About" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Use" },
];
