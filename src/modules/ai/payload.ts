import { summarize } from "@/modules/analysis/insights";
import type { DataProfile } from "@/modules/processing/schema";

// Only coarse report-level features are eligible for external processing.
export function aiPayload(profile: DataProfile) {
  if (profile.rows < 20) return null;

  const { completeness } = summarize(profile);
  const details = profile.analysis?.details.filter(({ role, kind }) =>
    role !== "sensitive" && role !== "identifier" && kind === "number") ?? [];
  const band = (count: number) => count === 0 ? "none" : count <= 3 ? "few" : "several";

  return {
    size: profile.rows < 100 ? "small" : profile.rows < 1_000 ? "medium" : "large",
    missingness: completeness === 1 ? "none" : completeness >= 0.95 ? "low" : completeness >= 0.8 ? "moderate" : "high",
    duplicateRows: profile.analysis ? profile.analysis.duplicateRows > 0 : null,
    measurableColumns: band(details.length),
    columnsWithOutliers: band(details.filter(({ outliers }) => outliers && outliers > 0).length),
    trends: {
      up: band(details.filter(({ trend }) => trend?.direction === "up").length),
      down: band(details.filter(({ trend }) => trend?.direction === "down").length),
      flat: band(details.filter(({ trend }) => trend?.direction === "flat").length),
    },
    extendedAnalysis: Boolean(profile.analysis),
    ...(profile.processing?.domainAnalysis ? {
      domain: profile.processing.domainAnalysis.domain,
      domainKpis: band(profile.processing.domainAnalysis.metrics.length),
    } : {}),
  };
}

export type AiPayload = NonNullable<ReturnType<typeof aiPayload>>;
