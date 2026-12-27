import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The Docker image asks for a self-contained server. Everywhere else the normal build stays.
  // pg, sharp and @prisma/client are already on Next's own list of external packages.
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
  // Local study history and user uploads belong to the runtime, never the web bundle.
  outputFileTracingExcludes: {
    // Next matches exclusions against absolute paths too. Vercel builds in
    // /vercel/build, where "build/**/*" would exclude the server itself.
    "/*": [".storage/**/*", ...(process.env.VERCEL ? [] : ["build/**/*"]),
      "test-results/**/*", "desktop/**/*", ".env*"],
  },
};

export default nextConfig;
