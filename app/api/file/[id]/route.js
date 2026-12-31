// One saved submission, in the shape the file screens read.
//
// The screens were built against data/files.js and have been showing a
// recorded run. This is what lets them show a submission that really arrived:
// the stored documents, the Reader's facts and the Checker's problems,
// reshaped by lib/fileFromSubmission.js.
//
// The Email writer runs here, once, if the Checker found problems and no draft
// has been written yet. Its draft is saved as an agent run, so refreshing the
// page does not write a second one. Nothing is sent: the draft goes to the
// screen, and a person presses send.
import { NextResponse } from "next/server";
import { getSubmission, saveRun } from "@/lib/db/submissions";
import { dbConfigured } from "@/lib/db/supabase";
import { fileFromSubmission, progressFromSubmission } from "@/lib/fileFromSubmission";
import { runEmailWriter } from "@/lib/agents/email-writer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const nameFrom = (address) => {
  const m = /^\s*"?([^"<]*?)"?\s*</.exec(String(address ?? ""));
  return m?.[1]?.trim() || null;
};

export async function GET(request, { params }) {
  const { id } = await params;

  if (!dbConfigured()) {
    return NextResponse.json({ ok: false, why: "This deployment has no database, so only the demo files open." });
  }

  const { ok, submission, why } = await getSubmission(id);
  if (!ok || !submission) {
    return NextResponse.json({ ok: false, why: why ?? "There is no submission with that id." });
  }

  const data = fileFromSubmission(submission);

  if (data.agents.problems.length && !data.agents.emailDraft) {
    try {
      const email = await runEmailWriter(data.agents.problems, {
        brokerContact: data.brokerContact ?? nameFrom(submission.from_address) ?? "there",
        brokerFirm: data.broker ?? "the brokers",
        business: data.name,
        assistant: "Priya Raman",
      });
      if (email) {
        await saveRun(id, "email", { email });
        data.agents.emailDraft = email;
      }
    } catch (error) {
      // The file still opens. The person writes the email themselves.
      data.agents.emailProblem = error.message;
    }
  }

  return NextResponse.json({ ok: true, data, progress: progressFromSubmission(data) });
}
