import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

test("Supabase enforces ownership, atomic AI reservations and independent limits", async (t) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serverKey = process.env.SUPABASE_AI_SERVER_KEY;
  assert.ok(url && publicKey && serverKey, "Set local Supabase URL, public key and server key before running.");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname), "Use an isolated local Supabase instance.");

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serverKey, options);
  const fixture = randomUUID();

  async function setupAccount() {
    const client = createClient(url!, publicKey!, options);
    const signup = await client.auth.signUp({
      email: `ai-test-${randomUUID()}@example.com`,
      password: randomUUID(),
    });
    assert.equal(signup.error?.message, undefined);
    assert.ok(signup.data.user);
    const owner = signup.data.user.id;
    t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(owner)).error?.message, undefined); });
    assert.ok(signup.data.session, "Enable automatic email confirmation in the isolated test instance.");

    const { data, error } = await client.rpc("create_report", {
      source_name_input: "test.csv",
      profile_input: { rows: 20, columns: [{ name: "metric", missing: 0, unique: 2, numeric: { min: 1, max: 2, mean: 1.5 } }] },
    });
    assert.equal(error?.message, undefined);
    assert.equal(typeof data, "string");
    return { client, owner, id: data as string };
  }

  function params(account: Awaited<ReturnType<typeof setupAccount>>) {
    return {
      owner_input: account.owner, report_input: account.id,
      provider_input: "local-test-" + fixture, model_input: "gemini-db-fixture", plan_input: "free",
      account_monthly_input: 10, system_monthly_input: 1_000,
      provider_daily_input: 100, provider_minute_input: 100,
    };
  }

  async function reserve(account: Awaited<ReturnType<typeof setupAccount>>, override?: Partial<ReturnType<typeof params>>) {
    const { data, error } = await admin.rpc("reserve_ai_call", { ...params(account), ...override });
    assert.equal(error?.message, undefined);
    return data;
  }

  const owner = await setupAccount();
  const other = await setupAccount();
  assert.ok((await owner.client.rpc("reserve_ai_call", params(owner))).error);
  assert.deepEqual(await reserve(owner, { owner_input: other.owner }), { status: "missing" });

  const results = await Promise.all(Array.from({ length: 8 }, () => reserve(owner)));
  const reserved = results.filter(({ status }) => status === "reserved");
  assert.equal(reserved.length, 1);
  assert.equal(results.filter(({ status }) => status === "pending").length, 7);
  const { id } = reserved[0];

  assert.ok((await owner.client.from("ai_usage").update({ status: "provider_error" }).eq("id", id)).error);
  assert.deepEqual((await other.client.from("ai_usage").select("id").eq("id", id)).data, []);
  assert.equal((await owner.client.rpc("my_ai_usage")).data.calls, 1);
  assert.equal((await other.client.rpc("my_ai_usage")).data.calls, 0);

  assert.deepEqual(await reserve(other, { account_monthly_input: 0 }), { status: "account_limit" });
  assert.deepEqual(await reserve(other, { system_monthly_input: 0 }), { status: "system_limit" });
  assert.deepEqual(await reserve(other, { provider_daily_input: 0 }), { status: "provider_limit" });
  assert.deepEqual(await reserve(other, { provider_minute_input: 0 }), { status: "provider_limit" });

  const settled = await admin.from("ai_usage").update({
    status: "rate_limited", finished_at: new Date().toISOString(),
  }).eq("id", id);
  assert.equal(settled.error?.message, undefined);
  assert.deepEqual(await reserve(other), { status: "provider_limit" });

  const past = new Date(Date.now() - 120_000).toISOString();
  assert.equal((await admin.from("ai_usage").update({ finished_at: past }).eq("id", id)).error?.message, undefined);
  assert.equal((await reserve(other)).status, "reserved");
});
