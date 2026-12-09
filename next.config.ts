import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Los PDF suben por server action: el límite por defecto es 1 MB (Vercel admite hasta ~4,5 MB)
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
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
