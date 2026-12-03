import { z } from "zod";

export const formats = ["csv", "xlsx", "json"] as const;
export const cleaningModes = ["keep", "deduplicate", "complete"] as const;
export const domains = ["general", "seo", "marketing", "sales", "business", "finance", "hr", "technology"] as const;
export const processingOptions = z.object({
  cleaning: z.enum(cleaningModes),
  domain: z.enum([...domains, "auto"]),
  groupBy: z.string().trim().max(100).refine((value) => !value.includes("\0")).transform((value) => value || undefined),
});
export type ProcessingOptions = z.infer<typeof processingOptions>;

const column = z.string().min(1).max(100);
const count = z.number().int().nonnegative();
const percent = z.number().min(0).max(100);

export const processingResult = z.object({
  version: z.literal(1),
  metadata: z.object({
    format: z.enum(formats),
    bytes: count,
    domain: z.enum(domains),
    cleaning: z.enum(cleaningModes),
  }),
  quality: z.object({
    inputRows: count,
    missingCells: count,
    duplicateRows: count,
    incompleteRemoved: count,
    duplicatesRemoved: count,
    invalidTypes: z.array(z.object({ column, count, expected: z.enum(["number", "date"]) })).max(30),
  }),
  aggregates: z.array(z.object({
    column, count, percentPresent: percent, sum: z.number().nullable(),
  })).min(1).max(30),
  grouping: z.object({
    column,
    metric: column.nullable(),
    groups: z.array(z.object({
      kind: z.enum(["value", "missing", "other"]),
      label: z.string().max(80).nullable(),
      count,
      percent,
      numeric: z.object({
        sum: z.number().nullable(), min: z.number(), max: z.number(), mean: z.number().nullable(),
      }).nullable(),
    })).min(1).max(12),
  }).nullable(),
  warnings: z.array(z.enum(["missing", "duplicates", "invalid_types", "outliers", "groups_limited"])).max(5),
  domainAnalysis: z.object({
    version: z.literal(1),
    domain: z.enum(domains).exclude(["general"]),
    selection: z.enum(["automatic", "manual"]),
    metrics: z.array(z.object({
      id: z.string().max(40), label: z.string().max(100), formula: z.string().max(250),
      unit: z.enum(["count", "percent", "source_amount", "source_score", "position", "ms"]),
      value: z.number().nullable(),
      groups: z.array(z.object({ label: z.string().max(120), value: z.number() })).max(4),
      warning: z.literal("threshold_exceeded").nullable(),
    })).max(20),
    unavailable: z.array(z.object({
      id: z.string().max(40), label: z.string().max(100), reason: z.literal("insufficient_data"),
    })).max(20),
  }).nullish(),
  domainMetrics: z.record(z.string().max(80), z.union([z.number(), z.boolean(), z.string().max(200), z.null()])),
});
