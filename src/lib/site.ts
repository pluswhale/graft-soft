export const site = {
  name: "Graftsoft",
  url: "https://www.graftsoft.com/",
  domain: "www.graftsoft.com",
  telegram: "https://t.me/pluswhale",
  telegramHandle: "t.me/pluswhale",
  socials: [
    { label: "Telegram", url: "https://t.me/graftsoft", icon: "telegram" },
    { label: "TikTok", url: "https://www.tiktok.com/@graftsoft", icon: "tiktok" },
    { label: "X", url: "https://x.com/graftsoft", icon: "x" },
    { label: "WhatsApp", url: "https://wa.me/79990000000", icon: "whatsapp" },
    { label: "YouTube", url: "https://www.youtube.com/@graftsoft", icon: "youtube" },
  ],
} as const;

export function absoluteUrl(path = "/") {
  return new URL(path, site.url).toString();
}
