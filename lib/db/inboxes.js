// Remembering which inboxes have been connected.
//
// Written with the secret key, because this is the server vouching for a
// verified address. A signed-in person can read their own row and no other,
// which row level security enforces rather than this code.
import { db } from "./supabase.js";
import { tagFor } from "../inbox/tag.js";

export async function saveInbox(userId, email) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured." };

  const { error } = await client
    .from("connected_inboxes")
    .upsert({ user_id: userId, email, tag: tagFor(email) }, { onConflict: "user_id" });

  if (error) return { ok: false, why: error.message };
  return { ok: true };
}

export async function getInbox(userId) {
  const client = db();
  if (!client) return null;

  const { data, error } = await client
    .from("connected_inboxes")
    .select("email, tag, connected_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
}
