// Prepare one sample email.
//
// The mailbox is a stand-in; this is not. It hands the real bytes of a real
// .eml to the same prepareAndStore the connected mailbox uses, so the Reader
// opens every page and every row and the Checker compares what it found with
// the appetite guide. Nothing here knows the answers in advance.
import { NextResponse } from "next/server";
import { sampleRaw } from "@/lib/inbox/sampleMailbox";
import { prepareAndStore } from "@/lib/inbox/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ ok: false, why: "No message chosen." });

  let raw;
  try {
    raw = await sampleRaw(id);
  } catch (error) {
    return NextResponse.json({ ok: false, why: `That sample email could not be opened. ${error.message}` });
  }
  if (!raw) return NextResponse.json({ ok: false, why: "That is not one of the sample emails." });

  try {
    // simulated: true marks the row for what it is - an email that never
    // arrived. Everything the agents found in it is real.
    const { submission, reader, problems, prepared, stored } = await prepareAndStore(
      { raw },
      { simulated: true },
    );

    return NextResponse.json({
      ok: true,
      id,
      sample: true,
      from: submission.email.from,
      subject: submission.email.subject,
      date: submission.email.date,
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
    return NextResponse.json({ ok: false, why: error.message });
  }
}
