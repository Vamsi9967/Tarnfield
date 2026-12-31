// The deployed product's own email address.
//
// A serverless app cannot sit and watch a mailbox: it only wakes when
// something calls it. So mail is PUSHED here by an email service that owns
// the address (Cloudflare Email Routing, Postmark, Mailgun), or by Gmail's
// push notifications. Either way this route receives the whole raw message
// and hands it to the same reader the sample files use.
//
// This is ordinary software, not an agent. Noticing a new email never was an
// agent's job.
import { NextResponse } from "next/server";
import { readSubmission } from "@/lib/read/submission";
import { runReader } from "@/lib/agents/reader";
import { checkRequirements } from "@/lib/agents/requirements";
import { THIS_YEAR } from "@/data/files";
import { saveSubmission, saveRun } from "@/lib/db/submissions";
import { dbConfigured } from "@/lib/db/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

// Anyone can find a public URL. Without this, a stranger could spend the
// project's model budget by posting to it all day.
function allowed(request) {
  const secret = process.env.INBOUND_SECRET;
  if (!secret) return { ok: false, why: "This server has no INBOUND_SECRET set, so it accepts no mail." };
  const given = request.headers.get("x-inbound-secret");
  if (given !== secret) return { ok: false, why: "Wrong or missing x-inbound-secret header." };
  return { ok: true };
}

export async function POST(request) {
  const check = allowed(request);
  if (!check.ok) return NextResponse.json({ error: check.why }, { status: 401 });

  try {
    // Services differ: some post the raw message as the body, some wrap it in
    // JSON. Accept both, so the same endpoint works whichever you choose.
    const type = request.headers.get("content-type") ?? "";
    let raw;
    if (type.includes("application/json")) {
      const body = await request.json();
      const field = body.raw ?? body.rawEmail ?? body.message ?? body.mime;
      if (!field) return NextResponse.json({ error: 'JSON must carry the whole email in "raw".' }, { status: 400 });
      raw = Buffer.from(field, body.encoding === "base64" ? "base64" : "utf8");
    } else {
      raw = Buffer.from(await request.arrayBuffer());
    }
    if (!raw.length) return NextResponse.json({ error: "The message was empty." }, { status: 400 });

    const submission = await readSubmission(raw);
    const reader = await runReader(submission);

    const result = {
      receivedAt: new Date().toISOString(),
      from: submission.email.from,
      subject: submission.email.subject,
      documents: submission.documents.map((d) => ({
        doc: d.doc, type: d.type, pageCount: d.pageCount ?? null, rowCount: d.rowCount ?? null,
      })),
      unreadable: submission.unreadable ?? [],
      kind: reader.kind,
      kindReason: reader.kindReason,
      facts: reader.facts,
      checkedCount: reader.checkedCount,
      problems: reader.kind === "New submission"
        ? checkRequirements(submission, reader.facts, THIS_YEAR)
        : [],
    };

    // Store it, so the submission is still there after this request ends. On
    // Vercel each request runs in its own short-lived process, so without this
    // a forwarded submission would be read and then lost.
    //
    // The business name comes from a fact the Reader found and the source
    // check passed, never from a placeholder: a placeholder is an invitation
    // to invent one.
    const named = result.facts.find((f) => /business name/i.test(f.name) && f.checked);
    const saved = await saveSubmission({
      ...result,
      business: named ? String(named.value) : null,
    });

    if (saved.ok) {
      await saveRun(saved.id, "reader", {
        kind: result.kind,
        kindReason: result.kindReason,
        facts: result.facts,
        checkedCount: result.checkedCount,
      });
      if (result.problems.length) {
        await saveRun(saved.id, "checker", { problems: result.problems });
      }
    }

    return NextResponse.json({
      ...result,
      stored: saved.ok,
      id: saved.id ?? null,
      // Say why, rather than failing quietly. A submission that was read but
      // not saved is worth knowing about.
      storeError: saved.ok ? null : saved.why,
    });
  } catch (error) {
    return NextResponse.json({ error: error.apiMessage ?? error.message }, { status: 502 });
  }
}

export async function GET() {
  return NextResponse.json({
    accepts: "POST, the whole raw email, with an x-inbound-secret header",
    configured: Boolean(process.env.INBOUND_SECRET),
    stores: dbConfigured(),
  });
}
