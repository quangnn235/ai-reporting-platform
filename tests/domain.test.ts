import assert from "node:assert/strict";
import { test } from "node:test";
import { aiPayload } from "@/modules/ai/payload";
import { processDataset } from "@/modules/processing/python";

test("worker returns versioned domain metrics while AI receives only approved summary signals", async () => {
  const csv = "Campaign,Leads,Conversions,Visits\n" + "DoNotSendCampaign,13,2,37\n".repeat(20);
  const profile = await processDataset(Buffer.from(csv), "csv", { domain: "auto", cleaning: "keep", groupBy: undefined });
  assert.equal(profile.processing?.metadata.domain, "marketing");
  const analysis = profile.processing?.domainAnalysis;
  assert.equal(analysis?.selection, "automatic");
  assert.equal(analysis?.metrics.find(item => item.id === "leads")?.value, 260);
  assert.ok(analysis?.metrics.some(item => item.groups[0]?.label === "DoNotSendCampaign"));
  const payload = aiPayload(profile);
  assert.equal(payload?.domain, "marketing");
  assert.doesNotMatch(JSON.stringify(payload), /DoNotSendCampaign|260|Leads|Conversions/);
});

test("worker reports uncertain automatic classifications without guessing", async () => {
  const csv = Buffer.from("Name,Value\nA,2\nB,3");
  await assert.rejects(processDataset(csv, "csv", { domain: "auto", cleaning: "keep", groupBy: undefined }), /domain_selection_required/);
  const profile = await processDataset(csv, "csv", { domain: "finance", cleaning: "keep", groupBy: undefined });
  assert.equal(profile.processing?.domainAnalysis?.metrics.length, 0);
  assert.equal(profile.processing?.domainAnalysis?.selection, "manual");
});
