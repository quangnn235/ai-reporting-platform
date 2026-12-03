import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: { "/*": ["./processing/profile_csv.py", "./processing/analysis.py"] },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};
export default config;
