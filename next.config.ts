import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Auth-gated, per-user pages read cookies on every request; we opt out of
  // Cache Components and render those routes dynamically.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  serverExternalPackages: ["mammoth"],
};

export default nextConfig;
