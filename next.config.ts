import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // svg-captcha reads its font with __dirname at load time. Bundling moves __dirname, so the file is not found.
  // Keeping these packages external makes them load from node_modules as they are.
  serverExternalPackages: ["svg-captcha", "react-next-captcha"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
