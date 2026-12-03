import assert from "node:assert/strict";
import { test } from "node:test";
import writeExcelFile from "write-excel-file/node";
import { authorization, connectors, publicAddress, recordsAt, verifyEndpoint } from "@/modules/integration/connectors";
import { discoverDataset, processDataset } from "@/modules/processing/python";

const options = { cleaning: "keep", domain: "general", groupBy: undefined } as const;

test("discovers fields, IDs, missing keys and duplicate rows without guessing a domain", async () => {
  const result = await discoverDataset(Buffer.from(JSON.stringify([
    { id: "1", date: "2026-01-01", active: true, note: "yes" },
    { id: "2", date: "2026-01-02", active: false },
    { id: "2", date: "2026-01-02", active: false },
  ])), "json", { mapping: [] });
  assert.equal(result.rowCount, 3);
  assert.equal(result.duplicates, 1);
  assert.equal(result.inconsistent, true);
  assert.equal(result.fields.find((field) => field.name === "date")?.type, "date");
  assert.equal(result.fields.find((field) => field.name === "active")?.type, "boolean");
  assert.equal(result.fields.find((field) => field.name === "note")?.missing, 2);
});

test("applies mapping and XLSX sheet/range in the same pipeline as domain analysis", async () => {
  const workbook = await writeExcelFile([
    { sheet: "Intro", data: [["Skip"], [1]] },
    { sheet: "Ledger", data: [["title"], ["ignore", "amount", "Amount spent"], ["x", "111", 70]] },
  ]).toBuffer();
  const source = {
    sheet: "Ledger", range: "B2:C3", mapping: [
      { source: "amount", target: "Income", type: "number" as const },
      { source: "Amount spent", target: "Expenses", type: "number" as const },
    ],
  };
  const discovered = await discoverDataset(workbook, "xlsx", source);
  assert.deepEqual(discovered.sourceFields, ["amount", "Amount spent"]);
  const profile = await processDataset(workbook, "xlsx", { ...options, domain: "auto" }, source);
  assert.equal(profile.processing?.domainAnalysis?.domain, "finance");
  assert.equal(profile.processing?.domainAnalysis?.metrics.find((metric) => metric.id === "income_balance")?.value, 41);
  await assert.rejects(discoverDataset(Buffer.from("a\nnot-numeric"), "csv", {
    mapping: [{ source: "a", target: "amount", type: "number" }],
  }), /Dòng 1, cột a/);
});

test("combines two files only when identity is non-empty and unique", async () => {
  const first = "id,value\n01,6\n";
  const second = "value,id\n9,02";
  const source = { mapping: [], recordKey: "id", splitAt: Buffer.byteLength(first) };
  const result = await processDataset(Buffer.from(first + second), "csv", options, source);
  assert.equal(result.rows, 2);
  await assert.rejects(discoverDataset(Buffer.from(first + "id,value\n01,9"), "csv", source), /Ghép tệp/);
  const form = new FormData();
  form.set("file", new File([first], "one.csv"));
  form.set("file2", new File([second], "two.csv"));
  const payload = await connectors.csv.fetchData({
    type: "csv", configuration: { mapping: [], processing: options, recordKey: "id" }, authentication: "none", form,
  });
  assert.equal(payload.splitAt, Buffer.byteLength(first));
});

test("REST blocks unknown hosts, non-HTTPS, private DNS answers and POST unless enabled", async () => {
  const allowed = "api.example.test";
  assert.equal(verifyEndpoint("https://api.example.test/records", allowed, "GET", undefined).hostname, allowed);
  for (const rejected of ["http://api.example.test", "https://localhost", "https://169.254.169.254", "https://api.example.test:444", "https://user:secret@api.example.test", "https://other.test"]) {
    assert.throws(() => verifyEndpoint(rejected, allowed, "GET", undefined));
  }
  assert.throws(() => verifyEndpoint("https://api.example.test", allowed, "POST", undefined));
  await assert.rejects(publicAddress(allowed, async () => ["8.8.8.8", "127.0.0.1"]));
  await assert.rejects(publicAddress(allowed, async () => ["169.254.169.254"]));
});

test("REST authentication values are carried as headers and flat JSON is validated", () => {
  const form = new FormData();
  form.set("credential", "sample-test-value");
  assert.deepEqual(authorization("api_key", form), { "x-api-key": "sample-test-value" });
  assert.deepEqual(authorization("bearer", form), { authorization: "Bearer sample-test-value" });
  assert.deepEqual(recordsAt({ data: { rows: [{ value: 1 }] } }, "data.rows"), [{ value: 1 }]);
  assert.throws(() => recordsAt({ data: [{ nested: { value: 1 } }] }, "data"));
  assert.throws(() => recordsAt({}, "__proto__"));
});
