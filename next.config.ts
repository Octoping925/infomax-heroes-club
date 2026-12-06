import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  outputFileTracingIncludes: {
    "/api/matches/replays/parse": ["./vendor/heroprotocol/lib/**/*.js"],
  },
  images: {
    remotePatterns: [new URL("https://nexuscompendium.com/images/portraits/*")],
  },
  reactCompiler: true,
  typescript: {
    // npm run build already runs `next typegen && npm run ts:check` via TypeScript 7 native.
    // Skipping Next.js's built-in check avoids re-running the slower JS TypeScript 6 compiler.
    ignoreBuildErrors: true,
  },
  experimental: {
    turbopackRustReactCompiler: true,
    optimizePackageImports: ["es-toolkit"],
  },
};

export default nextConfig;
