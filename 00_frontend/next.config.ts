import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
  },
  cacheComponents: true,
  // Not immutable: assets get redrawn under the same file names.
  async headers() {
    const value = "public, max-age=86400, stale-while-revalidate=604800";
    return ["/foxy-hero", "/foxy-study", "/foxy-travel", "/foxy-library", "/assets"].map((d) => ({
      source: `${d}/:path*`,
      headers: [{ key: "Cache-Control", value }],
    }));
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
