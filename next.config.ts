import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep AGENTS.md hand-written: without these, `next dev` adds its own
  // instruction blocks to the file.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Room for a data file of MAX_FILE_SIZE, in src/lib/import/file-size.ts. The
    // default is 1 MB.
    serverActions: { bodySizeLimit: "4100kb" },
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
