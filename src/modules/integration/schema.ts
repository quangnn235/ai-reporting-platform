import { z } from "zod";
import { formats, processingOptions } from "@/modules/processing/result";

export const sourceTypes = [...formats, "rest"] as const;
export const authKinds = ["none", "api_key", "bearer", "basic"] as const;
const fieldName = z.string().trim().min(1).max(100).refine((value) => !value.includes("\0"));

export const mappingSchema = z.array(z.object({
  source: fieldName, target: z.union([fieldName, z.literal("")]),
  type: z.enum(["keep", "text", "number", "date", "boolean", "omit"]),
}).strict().refine(({ target, type }) => type === "omit" || Boolean(target))).max(30);

export const restSchema = z.object({
  endpoint: z.url().max(400).refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && !url.search && !url.hash
      && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(url.hostname) && !url.hostname.endsWith(".localhost");
  }),
  method: z.enum(["GET", "POST"]),
  recordsPath: z.string().regex(/^(?:[\w-]+(?:\.[\w-]+)*)?$/).max(80),
  pageParameter: z.string().regex(/^[\w-]*$/).max(30),
  pages: z.number().int().min(1).max(3),
}).strict().refine(({ pageParameter, pages }) => pages === 1 || Boolean(pageParameter));

export const configurationSchema = z.object({
  sheet: z.string().max(31).refine((value) => !value.includes("\0")).optional(),
  range: z.string().regex(/^[A-Z]{1,3}[1-9][0-9]{0,6}:[A-Z]{1,3}[1-9][0-9]{0,6}$/).optional(),
  mapping: mappingSchema,
  recordKey: fieldName.optional(),
  processing: z.preprocess((value) => value && typeof value === "object" ? { groupBy: "", ...value } : value, processingOptions),
  rest: restSchema.optional(),
}).strict();

export const discoverySchema = z.object({
  fields: z.array(z.object({
    name: z.string(), type: z.enum(["empty","date","boolean","number","mixed","text"]),
    missing: z.number().int().nonnegative(), possibleId: z.boolean(),
  })).max(30),
  rows: z.array(z.array(z.string().nullable()).max(12)).max(8),
  sourceFields: z.array(z.string()).min(1).max(30),
  rowCount: z.number().int().positive().max(25_000),
  duplicates: z.number().int().nonnegative(),
  inconsistent: z.boolean(),
});

export type Discovery = z.infer<typeof discoverySchema>;
export type SourceConfiguration = z.infer<typeof configurationSchema>;
export type AuthKind = (typeof authKinds)[number];
export type SourceType = (typeof sourceTypes)[number];
