// Run the agents on any email file.
//
//   npm run agents -- path/to/an-email.eml
//
// In Gmail: open the message, the three dots, "Download message". That gives
// you a .eml file, which is the whole email: the text and every attachment.
// Nothing here knows anything about Larkmoor.
import { readFile } from "node:fs/promises";
import { readSubmission } from "../lib/read/submission.js";
import { runReader } from "../lib/agents/reader.js";
import { checkRequirements } from "../lib/agents/requirements.js";
import { runEmailWriter } from "../lib/agents/email-writer.js";
import { THIS_YEAR } from "../data/files.js";

const file = process.argv[2];
if (!file) {
  console.error("Give it an email file:  npm run agents -- path/to/email.eml");
  process.exit(1);
}

const submission = await readSubmission(await readFile(file));

console.log(`\nFrom:    ${submission.email.from}`);
console.log(`Subject: ${submission.email.subject}\n`);

console.log("What was attached, and how much of it could be read:");
for (const doc of submission.documents) {
  const size = doc.pageCount ? `${doc.pageCount} pages` : doc.rowCount ? `${doc.rowCount} rows` : "the email itself";
  console.log(`  ${doc.doc} — ${doc.type}, ${size}, ${doc.pieces.length} readable pieces`);
}
for (const bad of submission.unreadable ?? []) {
  console.log(`  ${bad.filename} — could not be read (${bad.why ?? bad.contentType})`);
}

console.log("\nReader");
const reader = await runReader(submission);
console.log(`  This email is: ${reader.kind}`);
console.log(`  Why: ${reader.kindReason}`);
console.log(`  ${reader.facts.length} facts, ${reader.checkedCount} with a source that checks out, ${reader.notFoundCount} not found\n`);
for (const fact of reader.facts.slice(0, 12)) {
  console.log(`    ${fact.name}: ${fact.value}`);
  console.log(`        ${fact.source ?? "no source"}`);
}
if (reader.facts.length > 12) console.log(`    ...and ${reader.facts.length - 12} more`);

// The Checker only runs on a submission. On anything else there is nothing to
// check against, and reporting a missing claims history for a dinner invitation
// would be noise, not a finding.
if (reader.kind !== "New submission") {
  console.log(`\nChecker\n  Not run. The Reader says this is "${reader.kind}", not a new submission.\n`);
  process.exit(0);
}

console.log("\nChecker");
const problems = checkRequirements(submission, reader.facts, THIS_YEAR);
if (!problems.length) console.log("  Nothing missing and nothing conflicting.");
for (const p of problems) console.log(`  [${p.kind}] ${p.what}\n      ${p.detail}\n      sources: ${p.sources.join(" / ")}`);

if (problems.length) {
  console.log("\nEmail writer");
  // The business name comes from what the Reader actually found, never from a
  // placeholder: a placeholder is an invitation for the writer to invent one.
  const named = reader.facts.find((f) => /business name/i.test(f.name) && f.checked);
  const email = await runEmailWriter(problems, {
    brokerContact: submission.email.from.replace(/<.*/, "").trim() || "there",
    brokerFirm: "the broker",
    business: named ? String(named.value) : "this submission",
    assistant: "Priya Raman",
  });
  if (email.invented?.length) {
    console.log(`\n  WARNING: the writer used names that are not in the facts: ${email.invented.join(", ")}`);
    console.log("  The email is not ready to send.");
  }
  console.log(`\n  Subject: ${email.subject}\n`);
  console.log(email.body.split("\n").map((l) => "  " + l).join("\n"));
}
console.log();
