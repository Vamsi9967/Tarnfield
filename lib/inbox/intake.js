// One email, prepared and stored.
//
// This is the piece between the mailbox and the dashboard. It is ordinary
// software, not an agent: it hands raw bytes to the reader, runs the two
// agents that can run without a person, and writes what they said to the
// database so a screen can show it.
//
// Storing is best effort. If the database is missing or slow the preparation
// still finishes and the caller still gets the result, because the person
// watching a terminal needs to see it either way.
import { readSubmission } from "../read/submission.js";
import { runReader } from "../agents/reader.js";
import { checkRequirements } from "../agents/requirements.js";
import { saveSubmission, saveRun } from "../db/submissions.js";
import { THIS_YEAR } from "../../data/files.js";

export async function prepareAndStore(
  mail,
  { thisYear = THIS_YEAR, store = true, simulated = false, declaredKind = null } = {},
) {
  const started = Date.now();
  // Either raw email bytes, or a submission already read from dropped files.
  const submission = mail.submission ?? (await readSubmission(mail.raw));
  const reader = await runReader(submission);

  // What this file is. Normally the Reader works it out from the email.
  //
  // Where a person added the documents by hand there is no email to judge, and
  // the person has already said what they are by adding them. That is their
  // decision, not an agent's, so it is taken as given here. The Reader's own
  // opinion is still saved with its run, so the record shows both.
  const kind = declaredKind ?? reader.kind;
  const kindReason = declaredKind
    ? "A person added these documents as a new submission. There was no email for the Reader to judge."
    : reader.kindReason ?? null;

  // The Checker only has something to say about a new submission.
  const problems =
    kind === "New submission"
      ? checkRequirements(submission, reader.facts, thisYear)
      : null;

  const business =
    reader.facts?.find((f) => f.id === "name")?.value ??
    reader.facts?.find((f) => f.name === "Business name")?.value ??
    null;

  // The caller may know who sent this and when, because the mailbox told it.
  // Where it does not, the email says so itself: every .eml carries its own
  // From, Subject and Date. Falling back to those means a saved submission is
  // never missing a sender just because the caller had nothing to hand.
  const sentAt = mail.date ?? submission.email.date ?? null;
  const when = sentAt ? new Date(sentAt) : null;

  const prepared = {
    receivedAt: when && !Number.isNaN(when.getTime()) ? when.toISOString() : new Date().toISOString(),
    from: mail.from ?? submission.email.from ?? null,
    subject: mail.subject ?? submission.email.subject ?? null,
    kind,
    kindReason,
    business,
    documents: submission.documents ?? [],
    unreadable: submission.unreadable ?? [],
    // True only where the mailbox was a stand-in. The documents, the reading
    // and the problems are real either way; this says the email did not arrive.
    simulated,
    stage: problems?.length ? "Needs check" : "Just arrived",
  };

  const result = { submission, reader, kind, kindReason, problems, prepared, stored: null };
  if (!store) return result;

  const saved = await saveSubmission(prepared);
  result.stored = saved;
  if (!saved.ok) return result;

  const seconds = Number(((Date.now() - started) / 1000).toFixed(1));
  await saveRun(saved.id, "reader", reader, { seconds, model: reader.model ?? null, provider: reader.provider ?? null });
  if (problems) await saveRun(saved.id, "checker", { problems }, { seconds: 0 });

  return result;
}
