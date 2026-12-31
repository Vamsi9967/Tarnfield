// The one place that builds a Supabase client.
//
// The secret key goes past row level security, so it must never reach the
// browser. There is no NEXT_PUBLIC_ version of it anywhere in this project,
// and this file is only ever imported from server code.
//
// Supabase renamed its keys: a new project issues sb_publishable_... and
// sb_secret_... in place of the older anon and service_role JWTs. Both names
// are read here so the project works either way.
//
// With no keys set, db() returns null and every caller carries on without a
// database. That is deliberate: the deployed demo must still run the agents
// and show the recorded run even if the database is down or not configured.
import { createClient } from "@supabase/supabase-js";

let client;

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = secretKey();
  if (!url || !key) return null;
  if (!client) {
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}

function secretKey() {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

export function dbConfigured() {
  return Boolean(process.env.SUPABASE_URL && secretKey());
}
