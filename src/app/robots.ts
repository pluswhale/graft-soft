import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

// "*" already covers search and AI crawlers (Googlebot, YandexBot, OAI-SearchBot, GPTBot, ClaudeBot, PerplexityBot).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
