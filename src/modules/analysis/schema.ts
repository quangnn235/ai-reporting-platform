import { z } from "zod";

export const roles = ["unknown", "time", "identifier", "sensitive", "revenue", "cost", "quantity", "rate"] as const;

const trendSchema = z.object({
  unit: z.enum(["month", "day"]),
  aggregation: z.enum(["sum", "mean"]),
  periods: z.number().int().min(2).max(25_000),
  direction: z.enum(["up", "down", "flat"]),
  previous: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
  current: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
  previousValue: z.number(),
  currentValue: z.number(),
  percentChange: z.number().nullable(),
});

export const analysisSchema = z.object({
  duplicateRows: z.number().int().nonnegative(),
  dateColumn: z.number().int().nonnegative().nullable(),
  details: z.array(z.object({
    kind: z.enum(["empty", "number", "date", "boolean", "category", "text"]),
    role: z.enum(roles),
    median: z.number().nullable(),
    total: z.number().nullable(),
    outliers: z.number().int().nonnegative().nullable(),
    trend: trendSchema.nullable(),
  })).min(1).max(30),
});
