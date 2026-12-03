import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: { "/*": ["./processing/profile_csv.py", "./processing/analysis.py", "./processing/ingestion.py", "./processing/integration.py", "./processing/domains.py", "./processing/domain_config.py", "./processing/domain_detection.py", "./processing/domain_analysis.py"] },
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};
export default config;
