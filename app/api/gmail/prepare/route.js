// Prepare one email from the connected mailbox.
//
// This is the whole point of the connection: take a real message, read the
// email and every PDF and spreadsheet attached to it, work out what it is, and
// say what is missing. The same code that reads the sample submission reads
// this one - a Gmail message in raw form is an .eml.
//
// Nothing is sent, nothing is marked read, nothing in the mailbox changes.
import { NextResponse } from "next/server";
import { connection } from "@/lib/google/oauth";
import { rawMessage } from "@/lib/google/gmail";
import { prepareAndStore } from "@/lib/inbox/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request) {
  const held = await connection();
  if (!held?.access) {
    return NextResponse.json({ ok: false, why: "No mailbox is connected." }, { status: 200 });
  }

  const body = await request.json().catch(() => ({}));
  const { id, from, subject, date } = body;
  if (!id) return NextResponse.json({ ok: false, why: "No message chosen." }, { status: 200 });

  let raw;
  try {
    raw = await rawMessage(held.access, id);
  } catch (error) {
    return NextResponse.json({ ok: false, why: `Gmail would not give us that message. ${error.message}` });
  }

  try {
    const { submission, reader, problems, prepared, stored } = await prepareAndStore({
      raw,
      from: from ?? null,
      subject: subject ?? null,
      date: date ?? null,
    });

    return NextResponse.json({
      ok: true,
      id,
      from: submission.email.from || from,
      subject: submission.email.subject || subject,
      date: submission.email.date || date,
      kind: reader.kind,
      kindReason: reader.kindReason,
      business: prepared.business,
      documents: submission.documents.map((d) => ({
        doc: d.doc,
        type: d.type,
        filename: d.filename ?? null,
        pieces: d.pieces.length,
      })),
      unreadable: submission.unreadable,
      facts: reader.facts,
      problems: problems ?? [],
      savedAs: stored?.ok ? stored.id : null,
    });
  } catch (error) {
    // An agent can fail: no key, a model that is busy, a document we cannot
    // open. The person is told, and the queue still works by hand.
    return NextResponse.json({ ok: false, why: error.message });
  }
}
