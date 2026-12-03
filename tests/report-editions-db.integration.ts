import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { defaultSettings } from "@/modules/report-editions/schema";

test("edition RLS protects list, update, delete and foreign source references", async (t) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const adminKey = process.env.SUPABASE_AI_SERVER_KEY;
  assert.ok(url && key && adminKey);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname));
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, adminKey, options);
  const register = async () => {
    const client = createClient(url, key, options);
    const { data, error } = await client.auth.signUp({ email: "edition-" + randomUUID() + "@example.com", password: randomUUID() });
    assert.equal(error, null);
    const user = data.user;
    assert.ok(user && data.session);
    t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(user.id)).error, null); });
    return client;
  };

  const owner = await register();
  const other = await register();
  const source = await owner.rpc("create_report", {
    source_name_input: "data.csv",
    profile_input: { rows: 1, columns: [{ name: "x", missing: 0, unique: 1, numeric: null }] },
  });
  assert.equal(source.error, null);
  const settings = defaultSettings("Owned edition", "general");
  const rejected = await other.from("report_editions").insert({ report_id: source.data, settings });
  assert.equal(rejected.error?.code, "23503");
  const first = await owner.from("report_editions").insert({ report_id: source.data, settings }).select("id").single();
  assert.equal(first.error, null);
  assert.ok(first.data);
  const id = first.data.id;
  assert.deepEqual((await other.from("report_editions").select("id").eq("id", id)).data, []);
  assert.deepEqual((await other.from("report_editions").update({ settings }).eq("id", id).select("id")).data, []);
  assert.deepEqual((await other.from("report_editions").delete().eq("id", id).select("id")).data, []);
  const saved = await owner.from("report_editions").update({ settings: { ...settings, title: "Changed" } })
    .eq("id", id).eq("revision", 0).select("revision, settings").single();
  assert.equal(saved.error, null);
  assert.equal(saved.data?.revision, 1);
  assert.equal(saved.data?.settings.title, "Changed");
  assert.deepEqual((await owner.from("report_editions").update({ settings })
    .eq("id", id).eq("revision", 0).select("id")).data, []);
  assert.deepEqual((await owner.from("report_editions").delete().eq("id", id).select("id")).data, [{ id }]);
});
