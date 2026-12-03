import assert from "node:assert/strict";
import { test } from "node:test";
import { processDataset } from "@/modules/processing/python";
import { defaultSettings, editionSettings, regenerateSettings } from "@/modules/report-editions/schema";
import { generateEdition } from "@/modules/report-editions/engine";
import { editionRows, exportEditionCsv, exportEditionExcel } from "@/modules/report-editions/export";

const cases = {
  seo: "Date,Organic Traffic,Clicks,Impressions\n2026-01-01,100,5,20\n2026-02-01,150,9,30",
  marketing: "Campaign,Leads,Conversions,Visits,Ad Spend,Attributed Revenue\nA,8,4,100,20,50\nB,10,8,200,40,70",
  business: "Date,Doanh thu,Đơn hàng,Profit\n2026-01-01,100,5,15\n2026-02-01,120,6,20",
  finance: "Income,Expenses,Budget,Actual Spend\n100,50,30,40",
  hr: "Date,Headcount,Hires,Departures\n2026-01-01,100,10,2\n2026-02-01,110,5,3",
  technology: "API Requests,Errors,Response Time (ms)\n200,6,120\n300,4,220",
} as const;

for (const key of Object.keys(cases) as (keyof typeof cases)[]) {
  test("produces a grounded " + key + " report without Gemini", async () => {
    const profile = await processDataset(Buffer.from(cases[key]), "csv", { domain: key, cleaning: "keep", groupBy: undefined });
    const settings = defaultSettings("Báo cáo đối chiếu", key);
    const report = generateEdition(profile, settings);
    assert.ok(report.kpis.length > 3);
    assert.ok(report.charts.every(({ points }) => points.length));
    assert.deepEqual(report.qualitative, []);
    if (key === "finance") assert.equal(report.recommendations[0]?.tracking, "Chênh lệch so với ngân sách");
    const rows = editionRows(report, { ...settings, visible: ["summary"] }, "2026-12-03", "sample.csv");
    assert.doesNotMatch(exportEditionCsv(rows), /"Chỉ số và dữ liệu"/);
  });
}

test("does not manufacture KPI values or changes and preserves unrelated edits on regeneration", async () => {
  const profile = await processDataset(Buffer.from("clicks,impressions\n5,0"), "csv", { domain: "seo", cleaning: "keep", groupBy: undefined });
  const settings = { ...defaultSettings("SEO", "seo"), overrides: { insights: "Keep", summary: "Reset" } };
  const report = generateEdition(profile, settings);
  assert.deepEqual(report.trendRows, []);
  assert.ok(!report.kpis.some((row) => row[0] === "CTR"));
  assert.deepEqual(regenerateSettings(settings, "summary").overrides, { insights: "Keep" });
  assert.deepEqual(regenerateSettings(settings, "all").overrides, {});
  assert.ok(!editionSettings.safeParse({ ...settings, periodStart: "2026-12-31", periodEnd: "2026-12-01" }).success);
});

test("exports numbers, Unicode notes and neutralized spreadsheet text", async () => {
  const csv = exportEditionCsv([["Ghi chú", "=2+2", -2], ['có "ngoặc"', null]]);
  assert.equal(csv, '\uFEFF"Ghi chú","\'=2+2",-2\r\n"có ""ngoặc""",');
  assert.deepEqual((await exportEditionExcel([["Ghi chú", 42]])).subarray(0, 2), Buffer.from("PK"));
});
