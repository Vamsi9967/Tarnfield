// Saving and reading submissions.
//
// Every function here answers with { ok, ... } instead of throwing. A database
// that is slow or missing must never stop an agent from finishing its reading:
// the person still needs to see what it found.
import { db } from "./supabase.js";

export async function saveSubmission(record) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured." };

  const { data, error } = await client
    .from("submissions")
    .insert({
      received_at: record.receivedAt,
      from_address: record.from,
      subject: record.subject ?? null,
      kind: record.kind,
      kind_reason: record.kindReason ?? null,
      business: record.business ?? null,
      documents: record.documents ?? [],
      unreadable: record.unreadable ?? [],
      stage: record.stage ?? "Just arrived",
      simulated: record.simulated ?? false,
    })
    .select("id")
    .single();

  if (error) return { ok: false, why: error.message };
  return { ok: true, id: data.id };
}

export async function saveRun(submissionId, agent, result, usage = {}) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured." };

  const { error } = await client.from("agent_runs").insert({
    submission_id: submissionId,
    agent,
    provider: usage.provider ?? null,
    model: usage.model ?? null,
    seconds: usage.seconds ?? null,
    result,
  });

  if (error) return { ok: false, why: error.message };
  return { ok: true };
}

export async function listSubmissions(limit = 50) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured.", rows: [] };

  const { data, error } = await client
    .from("submissions")
    .select("id, received_at, from_address, subject, kind, business, stage, label, simulated")
    .order("received_at", { ascending: false })
    .limit(limit);

  if (error) return { ok: false, why: error.message, rows: [] };
  return { ok: true, rows: data };
}

export async function getSubmission(id) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured." };

  const { data, error } = await client
    .from("submissions")
    .select("*, agent_runs(agent, ran_at, provider, model, seconds, result)")
    .eq("id", id)
    .single();

  if (error) return { ok: false, why: error.message };
  return { ok: true, submission: data };
}

const factValue = (run, test) =>
  (run?.result?.facts ?? []).find((f) => test(String(f.name ?? "").toLowerCase()))?.value ?? null;

// What really arrived, with what the agents said about each one.
//
// The dashboard needs both in one go: the email, and the Checker's problems.
// agent_runs is a child table, so Supabase can nest it in the same query.
export async function listArrivals(limit = 50) {
  const client = db();
  if (!client) return { ok: false, why: "No database configured.", rows: [] };

  const { data, error } = await client
    .from("submissions")
    .select(
      "id, received_at, from_address, subject, kind, kind_reason, business, documents, unreadable, stage, label, simulated, agent_runs(agent, ran_at, seconds, result)"
    )
    .order("received_at", { ascending: false })
    .limit(limit);

  if (error) return { ok: false, why: error.message, rows: [] };

  const rows = (data ?? []).map((row) => {
    const checker = (row.agent_runs ?? []).find((r) => r.agent === "checker");
    const reader = (row.agent_runs ?? []).find((r) => r.agent === "reader");
    return {
      id: row.id,
      receivedAt: row.received_at,
      from: row.from_address,
      subject: row.subject,
      kind: row.kind,
      kindReason: row.kind_reason,
      business: row.business,
      documents: row.documents ?? [],
      unreadable: row.unreadable ?? [],
      stage: row.stage,
      simulated: row.simulated,
      // Two facts the queue shows in its own columns. Taken from the Reader's
      // facts, where they carry the page they came from; null where the
      // documents never said.
      broker: factValue(reader, (n) => n.includes("broker firm")),
      coverNeeded: factValue(reader, (n) => n.includes("cover start") || n.includes("cover wanted from")),
      factCount: reader?.result?.facts?.length ?? null,
      checkedCount: reader?.result?.checkedCount ?? null,
      problems: checker?.result?.problems ?? null,
      seconds: reader?.seconds ?? null,
    };
  });

  return { ok: true, rows };
}
