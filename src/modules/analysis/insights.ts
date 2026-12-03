import type { DataProfile } from "@/modules/processing/schema";

export function summarize(profile: DataProfile) {
  const cells = profile.rows * profile.columns.length;
  const missing = profile.columns.reduce((sum, column) => sum + column.missing, 0);
  const numeric = profile.columns.filter((column) => column.numeric !== null);
  const mostMissing = profile.columns.reduce((highest, column) =>
    column.missing > highest.missing ? column : highest,
  );
  return { missing, completeness: (cells - missing) / cells, numeric, mostMissing };
}
