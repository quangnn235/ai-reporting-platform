import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

test("source RLS and atomic import deduplicate across simultaneous requests", async (t) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const adminKey = process.env.SUPABASE_AI_SERVER_KEY;
  assert.ok(url && key && adminKey);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
  const auth = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, adminKey, auth);
  async function account() {
    const client = createClient(url!, key!, auth);
    const { data, error } = await client.auth.signUp({ email: "source-" + randomUUID() + "@example.com", password: randomUUID() });
    assert.equal(error, null);
    assert.ok(data.session && data.user);
    const id = data.user.id;
    t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(id)).error, null); });
    return client;
  }
  const owner = await account();
  const other = await account();
  const config = { mapping: [], processing: { domain: "general", cleaning: "keep" } };
  const created = await owner.from("data_sources").insert({ name: "Source", source_type: "csv", configuration: config }).select("id").single();
  assert.equal(created.error, null);
  const id = created.data!.id;
  const payload = {
    source_input: id, configuration_input: config, fingerprint_input: "a".repeat(64),
    profile_input: { rows: 1, columns: [{ name: "field", missing: 0, unique: 1, numeric: null }] },
  };
  const results = await Promise.all([owner.rpc("record_source_sync", payload), owner.rpc("record_source_sync", payload)]);
  for (const result of results) assert.equal(result.error, null);
  assert.equal(results[0].data, results[1].data);
  assert.ok(results[0].data);
  assert.equal((await owner.from("source_syncs").select("id").eq("source_id", id)).data?.length, 1);
  assert.deepEqual((await other.from("data_sources").select("id").eq("id", id)).data, []);
  assert.deepEqual((await other.from("source_syncs").select("id").eq("source_id", id)).data, []);
  assert.ok((await other.rpc("record_source_sync", payload)).error);
  assert.ok((await owner.from("source_syncs").insert({ source_id: id })).error);
  assert.equal((await owner.from("data_sources").update({ status: "disconnected" }).eq("id", id)).error, null);
  assert.ok((await owner.rpc("record_source_sync", payload)).error);
  assert.equal((await owner.from("data_sources").delete().eq("id", id)).error, null);
  assert.equal((await owner.from("reports").select("id").eq("id", results[0].data)).data?.length, 1);
});
