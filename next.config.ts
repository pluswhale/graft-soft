import createMDX from "@next/mdx";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Разрешённые значения quality для next/image (в Next 16 — обязательный allowlist).
    // 90 — для скриншотов интерфейсов в кейсах: мелкий текст не «мылится», как на q75.
    qualities: [75, 90],
  },
  outputFileTracingIncludes: {
    "/api/assistant": ["./src/content/cases/*.mdx"],
  },
  pageExtensions: ["ts", "tsx"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [{ source: "/", destination: "/ru", permanent: true }];
  },
};

const withMDX = createMDX({
  options: {
    remarkPlugins: ["remark-frontmatter", ["remark-mdx-frontmatter", { name: "frontmatter" }]],
  },
});

export default withMDX(nextConfig);
