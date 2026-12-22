import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep AGENTS.md hand-written: without these, `next dev` adds its own
  // instruction blocks to the file.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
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
