import { z } from "zod";
import { analysisSchema } from "@/modules/analysis/schema";

import { formats, processingResult } from "./result";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export const profileSchema = z.object({
  rows: z.number().int().min(1).max(25_000),
  columns: z.array(z.object({
    name: z.string().min(1).max(100),
    missing: z.number().int().nonnegative(),
    unique: z.number().int().nonnegative(),
    numeric: z.object({ min: z.number(), max: z.number(), mean: z.number() }).nullable(),
  })).min(1).max(30),
  analysis: analysisSchema.optional(),
  processing: processingResult.optional(),
}).refine(({ rows, columns, analysis, processing }) =>
  (!analysis || (analysis.details.length === columns.length && analysis.duplicateRows < rows &&
    (analysis.dateColumn === null || analysis.dateColumn < columns.length) &&
    analysis.details.every(({ outliers }) => outliers === null || outliers <= rows))) &&
  (!processing || (
    (!processing.domainAnalysis || processing.metadata.domain === processing.domainAnalysis.domain) &&
    processing.quality.inputRows === rows + processing.quality.incompleteRemoved + processing.quality.duplicatesRemoved &&
    processing.quality.inputRows <= 25_000 &&
    processing.aggregates.length === columns.length &&
    processing.aggregates.every((entry, index) => entry.column === columns[index].name && entry.count === rows - columns[index].missing) &&
    (!processing.grouping || processing.grouping.groups.reduce((sum, group) => sum + group.count, 0) === rows)
  )) &&
  new Set(columns.map(({ name }) => name)).size === columns.length &&
  columns.every(({ missing, unique }) => missing <= rows && unique <= rows - missing &&
    (rows === missing ? unique === 0 : unique > 0)),
);

export type DataProfile = z.infer<typeof profileSchema>;

export function uploadFormat(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  return name.includes(".") ? formats.find((format) => extension === format) : undefined;
}

export function validateUpload(file: unknown): file is File {
  return file instanceof File && Boolean(uploadFormat(file.name)) &&
    file.name.length <= 120 && file.size > 0 && file.size <= MAX_UPLOAD_BYTES;
}
