import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep @relate/relate native koffi bindings external to Next.js server bundling
  serverExternalPackages: ["@relate/relate"],
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
