import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { summarize } from "@/modules/analysis/insights";
import { exportExcel } from "@/modules/exports/excel";
import { profileCsv } from "@/modules/processing/python";
import { MAX_UPLOAD_BYTES, profileSchema, validateUpload } from "@/modules/processing/schema";
import { utcMonthStart } from "@/modules/usage/limits";

test("accepts CSV uploads and rejects unsupported, empty, or oversized files", () => {
  assert.ok(validateUpload(new File(["one\n1"], "test.CSV")));
  assert.ok(!validateUpload(new File([], "empty.csv")));
  assert.ok(!validateUpload(new File(["one\n1"], "test.xls")));
  assert.ok(!validateUpload(new File([new Uint8Array(MAX_UPLOAD_BYTES + 1)], "large.csv")));
});

test("profiles the sample using the Python worker and summarizes completeness", async () => {
  const profile = await profileCsv(await readFile("public/examples/doanh-so.csv"));
  const summary = summarize(profile);
  assert.equal(profile.rows, 4);
  assert.equal(summary.mostMissing.name, "Đơn hàng");
  assert.equal(summary.missing, 1);
  assert.equal(summary.completeness, 11 / 12);
  assert.equal(summary.numeric.length, 2);
});

test("classifies malformed CSV as an input error", async () => {
  await assert.rejects(profileCsv(Buffer.from("name,name\nfoo,bar")), /invalid_csv/);
});

test("rejects impossible column counts and reports with duplicate column names", () => {
  const column = { name: "A", missing: 0, unique: 3, numeric: null };
  assert.ok(!profileSchema.safeParse({ rows: 2, columns: [column] }).success);
  assert.ok(!profileSchema.safeParse({ rows: 3, columns: [column, column] }).success);
});

test("generates an XLSX workbook from a valid profile", async () => {
  const profile = profileSchema.parse({
    rows: 2,
    columns: [{ name: "=1+1", missing: 0, unique: 2, numeric: { min: 1, max: 5, mean: 3 } }],
  });
  const workbook = await exportExcel("báo cáo.csv", profile);
  assert.equal(workbook.subarray(0, 4).toString("hex"), "504b0304");
  assert.ok(workbook.includes(Buffer.from("xl/worksheets/sheet2.xml")));
});

test("resets usage at the UTC month boundary", () => {
  assert.equal(utcMonthStart(new Date("2026-01-01T01:00:00+07:00")), "2025-12-01T00:00:00.000Z");
  assert.equal(utcMonthStart(new Date("2026-01-01T07:00:00+07:00")), "2026-01-01T00:00:00.000Z");
});
