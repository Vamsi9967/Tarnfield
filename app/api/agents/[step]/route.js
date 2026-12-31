// The agents, one step per request.
//
// Server only. The API key stays here and never reaches the browser.
//
// One step per request on purpose: a whole run takes about a minute, which is
// longer than a serverless function is allowed to think. Each step is a few
// seconds, and the screen advances when an agent really finishes.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { readGuide, readSubmission } from "@/lib/read/submission";
import { runReader } from "@/lib/agents/reader";
import { checkRequirements } from "@/lib/agents/requirements";
import { runEmailWriter } from "@/lib/agents/email-writer";
import { runRuleChecker } from "@/lib/agents/rule-checker";
import { runBriefer } from "@/lib/agents/briefer";
import { AgentError } from "@/lib/agents/model";
import { THIS_YEAR } from "@/data/files";

export const runtime = "nodejs";
export const maxDuration = 60;

const SAMPLES = {
  larkmoor: "sample-files/larkmoor/covering-note.eml",
  "larkmoor-reply": "sample-files/larkmoor/brokers-reply.eml",
};

const read = (file) => readFile(path.join(process.cwd(), file));

async function load(which = "larkmoor") {
  const file = SAMPLES[which];
  if (!file) throw new AgentError(`There is no submission called "${which}".`);
  return readSubmission(await read(file));
}

export async function POST(request, { params }) {
  const { step } = await params;
  let body = {};
  try {
    body = await request.json();
  } catch {
    // no body is fine for the first step
  }

  try {
    switch (step) {
      case "parse": {
        // No agent and no model: this is ordinary parsing, and it is what gives
        // every fact an exact source. The screen shows it as its own step
        // because it is the part a person can check for themselves.
        const submission = await load(body.submission);
        return NextResponse.json({
          email: submission.email,
          documents: submission.documents.map((d) => ({
            doc: d.doc,
            type: d.type,
            pageCount: d.pageCount ?? null,
            rowCount: d.rowCount ?? null,
            pieces: d.pieces.length,
          })),
          unreadable: submission.unreadable ?? [],
        });
      }

      case "read": {
        const submission = await load(body.submission);
        const reader = await runReader(submission);
        return NextResponse.json({
          kind: reader.kind,
          kindReason: reader.kindReason,
          facts: reader.facts,
          checkedCount: reader.checkedCount,
          notFoundCount: reader.notFoundCount,
          meta: reader.meta,
          documents: submission.documents.map((d) => ({ doc: d.doc, type: d.type, pageCount: d.pageCount ?? null, rowCount: d.rowCount ?? null })),
        });
      }

      case "check": {
        // No model call. These are the guide's requirements, worked out in code.
        const submission = await load(body.submission);
        const problems = checkRequirements(submission, body.facts ?? [], THIS_YEAR);
        return NextResponse.json({ problems });
      }

      case "email": {
        const email = await runEmailWriter(body.problems ?? [], {
          brokerContact: body.brokerContact ?? "Dan Hollis",
          brokerFirm: body.brokerFirm ?? "Hollis Reed",
          business: body.business ?? "Larkmoor Hotel Group",
          assistant: body.assistant ?? "Priya Raman",
        });
        return NextResponse.json({ email });
      }

      case "rules": {
        const submission = await load(body.submission);
        const guide = await readGuide(await read("sample-files/appetite-guide.pdf"));
        const ruleCheck = await runRuleChecker(submission, guide, body.facts ?? []);
        return NextResponse.json({ ruleCheck });
      }

      case "brief": {
        const brief = await runBriefer(body.facts ?? [], body.rules ?? []);
        return NextResponse.json({ brief });
      }

      default:
        return NextResponse.json({ error: `There is no agent step called "${step}".` }, { status: 404 });
    }
  } catch (error) {
    // A failure a person can read. The screen shows this and offers to carry on
    // with the recorded run instead.
    const message = error instanceof AgentError ? error.message : `Something went wrong: ${error.message}`;
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
