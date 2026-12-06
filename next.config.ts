import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  outputFileTracingIncludes: {
    "/api/matches/replays/parse": ["./vendor/heroprotocol/lib/**/*.js"],
  },
  outputFileTracingExcludes: {
    "/gallery": ["./public/album/**"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [new URL("https://nexuscompendium.com/images/portraits/*")],
  },
  reactCompiler: true,
  experimental: {
    turbopackRustReactCompiler: true,
    optimizePackageImports: ["es-toolkit"],
  },
};

export default nextConfig;
