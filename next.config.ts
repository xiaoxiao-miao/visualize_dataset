import type { NextConfig } from "next";
import packageJson from "./package.json";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ["three"],
  // localFileUtils.ts uses Node.js `fs` and `path` for local dataset support.
  // Stub them out in the client bundle so the import resolves without error;
  // the actual calls are guarded by typeof-window checks and never run in browsers.
  webpack(config, { isServer }) {
    if (!isServer) {
      config.resolve.fallback = {
        ...((config.resolve.fallback as Record<string, unknown>) ?? {}),
        fs: false,
        path: false,
      };
    }
    return config;
  },
  // Avoid the 200-800ms cold-start cost of barrel-file imports.
  // react-icons re-exports thousands of icon components from /fa, etc.;
  // recharts and @huggingface/hub also have wide entry surfaces.
  experimental: {
    optimizePackageImports: ["react-icons", "recharts", "@huggingface/hub"],
  },
  generateBuildId: () => packageJson.version,
};

export default nextConfig;
