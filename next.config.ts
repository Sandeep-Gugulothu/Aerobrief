import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep @relate/relate native koffi bindings external to Next.js server bundling
  serverExternalPackages: ["@relate/relate"],
  // The graph is read from process.cwd() at runtime, so include it explicitly
  // in every server function that can open the Relate client.
  outputFileTracingIncludes: {
    "/*": [
      "./relate-store/*.rl",
      "./node_modules/@relate/relate-linux-*/package.json",
      "./node_modules/@relate/relate-linux-*/lib/librelate_ffi.so",
      "./node_modules/.pnpm/@relate+relate@*/node_modules/@relate/relate-linux-*/package.json",
      "./node_modules/.pnpm/@relate+relate@*/node_modules/@relate/relate-linux-*/lib/librelate_ffi.so",
    ],
  },
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
