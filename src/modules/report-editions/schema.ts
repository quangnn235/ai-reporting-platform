import { z } from "zod";
import { domains } from "@/modules/processing/result";

export const sections = ["summary", "kpis", "charts", "insights", "recommendations"] as const;
export type Section = (typeof sections)[number];
export const notes = ["summary", "insights", "recommendations"] as const;

export const editionSettings = z.object({
  title: z.string().trim().min(1).max(120),
  domain: z.enum(domains),
  periodStart: z.union([z.literal(""), z.iso.date()]),
  periodEnd: z.union([z.literal(""), z.iso.date()]),
  goal: z.string().trim().max(400),
  audience: z.enum(["personal", "staff", "leader", "manager", "owner"]),
  detail: z.enum(["summary", "standard", "detailed"]),
  language: z.enum(["vi", "en"]),
  visible: z.array(z.enum(sections)).min(1).max(sections.length)
    .refine((values) => new Set(values).size === values.length),
  overrides: z.object({
    summary: z.string().trim().max(800).optional(),
    insights: z.string().trim().max(800).optional(),
    recommendations: z.string().trim().max(800).optional(),
  }).strict(),
}).refine(({ periodStart, periodEnd }) =>
  (!periodStart && !periodEnd) || Boolean(periodStart && periodEnd && periodStart <= periodEnd),
);

export type EditionSettings = z.infer<typeof editionSettings>;

export function defaultSettings(name: string, domain: EditionSettings["domain"]): EditionSettings {
  return {
    title: name, domain, periodStart: "", periodEnd: "", goal: "", audience: "manager",
    detail: "standard", language: "vi", visible: [...sections], overrides: {},
  };
}

export function regenerateSettings(settings: EditionSettings, target: (typeof notes)[number] | "all") {
  const overrides = { ...settings.overrides };
  if (target === "all") return { ...settings, overrides: {} };
  delete overrides[target];
  return { ...settings, overrides };
}
