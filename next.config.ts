import type { NextConfig } from "next";

// Vercel adds the header that allows only HTTPS.
const SECURITY_HEADERS = [
  {
    // No other site can show JAT inside its own page and trick people into
    // clicking there, and forms can only send to JAT.
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'",
  },
  // Browsers must not guess another type for a file.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Addresses can hold a password reset token or an ID, so keep them in JAT.
  { key: "Referrer-Policy", value: "same-origin" },
  // JAT uses none of these.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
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
