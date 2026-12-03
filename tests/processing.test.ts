import assert from "node:assert/strict";
import { test } from "node:test";
import writeExcelFile from "write-excel-file/node";
import { aiPayload } from "@/modules/ai/payload";
import { processDataset } from "@/modules/processing/python";

const options = { cleaning: "keep", domain: "business", groupBy: "Category" } as const;

test("runs XLSX and UTF-8 JSON through the same validated worker contract", async () => {
  const xlsx = await writeExcelFile([["Category", "Revenue"], ["North", 9], ["South", 21]]).toBuffer();
  const json = Buffer.from('[{"Category":"North","Revenue":9},{"Category":"South","Revenue":21}]');
  const a = await processDataset(xlsx, "xlsx", options);
  const b = await processDataset(json, "json", options);
  assert.deepEqual(a.columns, b.columns);
  assert.deepEqual(a.processing?.grouping, b.processing?.grouping);
  assert.equal(a.processing?.metadata.format, "xlsx");
  assert.equal(b.processing?.metadata.format, "json");
});

test("keeps new group labels and aggregate values out of the Gemini projection", async () => {
  const csv = Buffer.from("Category,Revenue\n" + "Internal-only-label,937168\n".repeat(20));
  const profile = await processDataset(csv, "csv", options);
  assert.equal(profile.processing?.grouping?.groups[0].label, "Internal-only-label");
  const payload = aiPayload(profile);
  assert.ok(payload);
  assert.equal(payload.size, "small");
  assert.doesNotMatch(JSON.stringify(payload), /Internal-only-label|937168|Category|grouping/);
});
