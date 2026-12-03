import { z } from "zod";
import { analysisSchema } from "@/modules/analysis/schema";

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
}).refine(({ rows, columns, analysis }) =>
  (!analysis || (analysis.details.length === columns.length && analysis.duplicateRows < rows &&
    (analysis.dateColumn === null || analysis.dateColumn < columns.length) &&
    analysis.details.every(({ outliers }) => outliers === null || outliers <= rows))) &&
  new Set(columns.map(({ name }) => name)).size === columns.length &&
  columns.every(({ missing, unique }) => missing <= rows && unique <= rows - missing &&
    (rows === missing ? unique === 0 : unique > 0)),
);

export type DataProfile = z.infer<typeof profileSchema>;

export function validateUpload(file: unknown): file is File {
  return file instanceof File && /\.csv$/i.test(file.name) &&
    file.name.length <= 120 && file.size > 0 && file.size <= MAX_UPLOAD_BYTES;
}
