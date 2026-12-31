// Files a person dropped into Tarnfield.
//
// The mailbox is one way in. This is the other: someone has the documents on
// their desk and no email to forward. The files are read page by page and cell
// by cell by the same code that reads an attachment, and the same two agents
// run on them, so a dropped submission is not a lesser one.
//
// Nothing about the files is taken on trust. A name is only a name: the type
// is checked, the size is capped, and a file we cannot open is reported as
// unreadable rather than guessed at.
import { NextResponse } from "next/server";
import { readDropped } from "@/lib/read/submission";
import { prepareAndStore } from "@/lib/inbox/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const MOST_FILES = 10;
const BIGGEST = 20 * 1024 * 1024; // 20 MB each
const ALLOWED = /\.(pdf|xlsx)$/i;

export async function POST(request) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, why: "Those files did not arrive." });
  }

  const dropped = form.getAll("files").filter((f) => typeof f?.arrayBuffer === "function");
  if (!dropped.length) return NextResponse.json({ ok: false, why: "No files were chosen." });
  if (dropped.length > MOST_FILES) {
    return NextResponse.json({ ok: false, why: `That is more than ${MOST_FILES} files. Send one submission at a time.` });
  }

  const files = [];
  const refused = [];
  for (const file of dropped) {
    const filename = String(file.name ?? "").split(/[\\/]/).pop();
    if (!ALLOWED.test(filename)) {
      refused.push({ filename, why: "Tarnfield reads PDFs and spreadsheets only" });
      continue;
    }
    if (file.size > BIGGEST) {
      refused.push({ filename, why: "Larger than 20 MB" });
      continue;
    }
    files.push({ filename, bytes: Buffer.from(await file.arrayBuffer()) });
  }

  if (!files.length) {
    return NextResponse.json({ ok: false, why: "None of those files could be read.", refused });
  }

  try {
    const submission = await readDropped(files);
    // The person opened "Add a submission" and put these files in, so that is
    // what this is. There is no email for the Reader to classify, and guessing
    // from the documents alone makes it answer a question nobody asked.
    const { reader, kind, kindReason, problems, prepared, stored } = await prepareAndStore(
      {
        submission,
        from: "Added by hand in Tarnfield",
        subject: files.map((f) => f.filename).join(", "),
        date: new Date().toISOString(),
      },
      { declaredKind: "New submission" },
    );

    return NextResponse.json({
      ok: true,
      dropped: true,
      from: prepared.from,
      subject: prepared.subject,
      date: prepared.receivedAt,
      kind,
      kindReason,
      business: prepared.business,
      documents: submission.documents.map((d) => ({
        doc: d.doc,
        type: d.type,
        filename: d.filename ?? null,
        pieces: d.pieces.length,
      })),
      unreadable: [...submission.unreadable, ...refused],
      facts: reader.facts,
      problems: problems ?? [],
      savedAs: stored?.ok ? stored.id : null,
      why: stored?.ok ? null : stored?.why ?? null,
    });
  } catch (error) {
    return NextResponse.json({ ok: false, why: error.message });
  }
}
