import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Local study history and user uploads belong to the runtime, never the web bundle.
  outputFileTracingExcludes: {
    "/*": [".storage/**/*", "build/**/*", "test-results/**/*", "LearnAndType-main/**/*", "desktop/**/*", ".env*"],
  },
};

export default nextConfig;
