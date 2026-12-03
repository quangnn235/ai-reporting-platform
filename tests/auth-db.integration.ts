import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";

test("Supabase Auth provisions profiles and PostgreSQL isolates two accounts", async (t) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serverKey = process.env.SUPABASE_AI_SERVER_KEY;
  assert.ok(url && publishable && serverKey, "Configure local Supabase credentials first.");
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname), "Use an isolated local Supabase instance.");

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serverKey, options);
  const publicClient = () => createClient(url, publishable, options);
  const anon = publicClient();
  const report = {
    source_name_input: "isolation.csv",
    profile_input: { rows: 2, columns: [{ name: "Metric", missing: 0, unique: 2, numeric: null }] },
  };

  async function register() {
    const client = publicClient();
    const credentials = { email: `task3-${randomUUID()}@example.com`, password: randomUUID() };
    const signup = await client.auth.signUp(credentials);
    assert.equal(signup.error?.message, undefined);
    const user = signup.data.user;
    assert.ok(user);
    t.after(async () => { assert.equal((await admin.auth.admin.deleteUser(user.id)).error?.message, undefined); });
    assert.ok(signup.data.session, "Enable automatic email confirmation in the isolated test instance.");
    assert.equal((await client.auth.getUser()).data.user?.id, user.id);
    const profile = await client.from("profiles").select("user_id,display_name").single();
    assert.equal(profile.error?.message, undefined);
    assert.deepEqual(profile.data, { user_id: user.id, display_name: null });
    return { client, user, credentials };
  }

  const owner = await register();
  const other = await register();
  const duplicate = await anon.auth.signUp(owner.credentials);
  assert.equal(duplicate.data.session, null);
  assert.ok(!duplicate.error || ["user_already_exists", "email_exists"].includes(duplicate.error.code ?? ""));
  assert.equal((await anon.from("profiles").select("user_id")).error?.code, "42501");
  assert.equal((await anon.from("reports").select("id")).error?.code, "42501");
  assert.equal((await anon.rpc("create_report", report)).error?.code, "42501");

  const ownEdit = await owner.client.from("profiles").update({ display_name: "Chủ tài khoản" })
    .eq("user_id", owner.user.id).select("display_name").single();
  assert.equal(ownEdit.error?.message, undefined);
  assert.equal(ownEdit.data?.display_name, "Chủ tài khoản");
  const foreignRead = await other.client.from("profiles").select("user_id").eq("user_id", owner.user.id);
  assert.equal(foreignRead.error?.message, undefined);
  assert.deepEqual(foreignRead.data, []);
  const foreignEdit = await other.client.from("profiles").update({ display_name: "Không được phép" })
    .eq("user_id", owner.user.id).select("user_id");
  assert.equal(foreignEdit.error?.message, undefined);
  assert.deepEqual(foreignEdit.data, []);
  assert.equal((await owner.client.from("profiles").update({ user_id: other.user.id })
    .eq("user_id", owner.user.id)).error?.code, "42501");
  assert.equal((await owner.client.from("profiles").insert({ user_id: owner.user.id })).error?.code, "42501");

  const created = await owner.client.rpc("create_report", report);
  assert.equal(created.error?.message, undefined);
  assert.equal(typeof created.data, "string");
  assert.equal((await owner.client.from("reports").select("id").eq("id", created.data).single()).data?.id, created.data);
  const foreignReport = await other.client.from("reports").select("id").eq("id", created.data);
  assert.equal(foreignReport.error?.message, undefined);
  assert.deepEqual(foreignReport.data, []);

  assert.equal((await owner.client.auth.signOut({ scope: "local" })).error?.message, undefined);
  assert.equal((await owner.client.auth.getSession()).data.session, null);
  assert.equal((await owner.client.auth.signInWithPassword({ ...owner.credentials, password: randomUUID() })).error?.code, "invalid_credentials");
  const signedIn = await owner.client.auth.signInWithPassword(owner.credentials);
  assert.equal(signedIn.error?.message, undefined);
  assert.equal(signedIn.data.user?.id, owner.user.id);
});
