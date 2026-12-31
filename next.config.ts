import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The little development badge would sit on top of the game's own buttons.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // The sounds are kept once they have been fetched: their addresses change with them (see src/game/audio/soundFiles.ts).
  headers: () => [{ source: "/audio/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }],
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
