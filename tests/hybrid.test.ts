import assert from "node:assert/strict";
import { test } from "node:test";
import { aiConfig, aiLimits, estimateCost } from "@/modules/ai/config";
import { GeminiProvider } from "@/modules/ai/gemini";
import { aiPayload } from "@/modules/ai/payload";
import { runAnalysis } from "@/modules/ai/run";
import type { ProviderResult } from "@/modules/ai/provider";
import type { DataProfile } from "@/modules/processing/schema";

const profile: DataProfile = {
  rows: 20,
  columns: [{ name: "dữ liệu cá nhân secret@example.test", missing: 0, unique: 2, numeric: { min: 1, max: 12345678, mean: 6 } }],
  analysis: {
    duplicateRows: 3, dateColumn: null,
    details: [{ kind: "number", role: "sensitive", median: 2, total: null, outliers: 2, trend: null }],
  },
};

const payload = aiPayload(profile)!;
const fakeKey = ["test", "credential"].join("-");
const env = {
  AI_PROVIDER: "gemini", AI_MODEL: "gemini-test-model",
  AI_GEMINI_FREE_KEY: fakeKey, SUPABASE_AI_SERVER_KEY: "local-server-test",
};

test("statistics is available without keys and paid credentials require explicit approval", () => {
  assert.equal(aiConfig({}), null);
  assert.equal(aiConfig({ ...env, AI_GEMINI_FREE_KEY: "" }), null);
  assert.equal(aiConfig({ ...env, AI_PROVIDER_PLAN: "paid", AI_GEMINI_PAID_KEY: fakeKey }), null);
  assert.equal(aiConfig({ ...env, AI_ALLOW_PAID: "true" })?.plan, "free");
  assert.equal(aiConfig({ ...env, AI_PROVIDER_PLAN: "paid", AI_ALLOW_PAID: "true" }), null);
  assert.equal(aiConfig(env)?.plan, "free");
  assert.equal(aiLimits({ AI_ACCOUNT_MONTHLY_LIMIT: "n/a" }).accountMonthly, 0);
  assert.equal(estimateCost({ inputRate: 0, outputRate: 0 }), 0);
  assert.equal(estimateCost({ inputRate: 1, outputRate: 2 }), null);
  assert.equal(estimateCost({ inputRate: 1, outputRate: 2 }, 100, 50), 0.0002);
});

test("privacy projection removes names and values and rejects small data", () => {
  const text = JSON.stringify(payload);
  assert.ok(!text.includes("secret@example.test"));
  assert.ok(!text.includes("12345678"));
  assert.equal(payload.measurableColumns, "none");
  assert.equal(aiPayload({ ...profile, rows: 19 }), null);
});

test("Gemini adapter uses the key only in an HTTPS header, with bounded JSON output and token accounting", async () => {
  const narrative = {
    summary: "Dữ liệu có dấu hiệu trùng.", interpretations: ["Có dòng trùng."],
    hypotheses: ["Cần kiểm tra quy trình nhập liệu."], actions: ["Kiểm tra các dòng trùng."],
  };
  const http: typeof fetch = async (url, request) => {
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent");
    assert.equal(new Headers(request?.headers).get("x-goog-api-key"), fakeKey);
    assert.equal(request?.redirect, "error");
    assert.ok(!String(request?.body).includes(fakeKey));
    assert.ok(!String(request?.body).includes("secret@example.test"));
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(narrative) }] } }],
      usageMetadata: { promptTokenCount: 80, candidatesTokenCount: 40, thoughtsTokenCount: 5 },
    });
  };
  const result = await new GeminiProvider(fakeKey, env.AI_MODEL, http).generate(payload);
  assert.deepEqual(result, { status: "succeeded", narrative, inputTokens: 80, outputTokens: 45 });
});

test("Gemini distinguishes quota, HTTP error, invalid output, response limit and timeout", async () => {
  const cases: [typeof fetch, string][] = [
    [async () => new Response(null, { status: 429 }), "rate_limited"],
    [async () => new Response(null, { status: 503 }), "provider_error"],
    [async () => Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "{}" }] } }] }), "invalid_output"],
    [async () => new Response("x".repeat(32_769)), "invalid_output"],
    [async (_, request) => new Promise<Response>((_, reject) => {
      const keepAlive = setTimeout(() => reject(new Error("test timeout")), 2000);
      request?.signal?.addEventListener("abort", () => { clearTimeout(keepAlive); reject(request.signal?.reason); });
    }), "timeout"],
  ];
  for (const [http, status] of cases) {
    assert.equal((await new GeminiProvider(fakeKey, env.AI_MODEL, http, 25).generate(payload)).status, status);
  }
});

test("only reserved attempts invoke Gemini and failures settle without a second provider call", async () => {
  const id = "2d9b50a4-811a-44f9-9490-83d92de9e79c";
  const provider = { async generate(): Promise<ProviderResult> { throw new Error("network error"); } };
  for (const status of ["account_limit", "system_limit", "provider_limit", "already_done", "pending", "missing"] as const) {
    assert.equal(await runAnalysis(payload, provider, {
      reserve: async () => ({ status }),
      finish: async () => assert.fail("A denied reservation must not be settled"),
    }), status);
  }

  let settled = 0;
  assert.equal(await runAnalysis(payload, provider, {
    reserve: async () => ({ status: "reserved", id }),
    finish: async (reserved, result) => {
      assert.equal(reserved, id);
      assert.deepEqual(result, { status: "provider_error" });
      settled++;
    },
  }), "provider_error");
  assert.equal(settled, 1);
});
