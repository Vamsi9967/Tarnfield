// Runs all five agents on the real documents, in the order the product runs
// them, and saves the result to data/runs/larkmoor.json.
//
// The saved run is what the deployed app shows by default, so the link works
// whether or not a model answers at that moment. It is a real run, not sample
// data: the file records the model, the time and the tokens.
//
// Two stages, because the agents stop and wait for a person twice:
//   before the broker replies  — Reader, Checker, Email writer
//   after the broker replies   — Rule checker, Briefer, then the fixed label
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readGuide, readSubmission } from "../lib/read/submission.js";
import { runReader } from "../lib/agents/reader.js";
import { checkRequirements } from "../lib/agents/requirements.js";
import { runEmailWriter } from "../lib/agents/email-writer.js";
import { runRuleChecker } from "../lib/agents/rule-checker.js";
import { runBriefer } from "../lib/agents/briefer.js";
import { labelFile } from "../lib/rules.js";
import { THIS_YEAR, AGE_LIMIT } from "../data/files.js";
import { claimYears } from "../lib/agents/counted.js";
import { PROVIDER, MODEL } from "../lib/agents/model.js";

const say = (s) => console.log(s);
const usageOf = (r) => r.usage ?? r.meta.usage;
const msOf = (r) => r.ms ?? r.meta.ms;

const submission = await readSubmission(await readFile("sample-files/larkmoor/covering-note.eml"));
const guide = await readGuide(await readFile("sample-files/appetite-guide.pdf"));

// ---------------------------------------------- before the broker replies
say("\nBEFORE THE BROKER REPLIES");

say("  Reader");
const reader = await runReader(submission);
say(`      ${reader.kind} — ${reader.facts.length} facts, ${reader.checkedCount} with a source that checks out`);

say("  Checker");
const problems = checkRequirements(submission, reader.facts, THIS_YEAR);
problems.forEach((p) => say(`      [${p.kind}] ${p.what}`));
if (!problems.length) say("      no problems found");

say("  Email writer");
const email = await runEmailWriter(problems, {
  brokerContact: "Dan Hollis",
  brokerFirm: "Hollis Reed",
  business: "Larkmoor Hotel Group",
  assistant: "Priya Raman",
});
say(`      "${email.subject}" — covers every problem: ${email.complete ? "yes" : "NO, missed " + email.missed.join(", ")}`);

// ---------------------------------------------- after the broker replies
// Dan sends a corrected claims history and confirms fourteen locations.
// Priya approves the facts, correcting the count on the form from 12 to 14.
say("\nAFTER THE BROKER REPLIES");
const reply = await readSubmission(await readFile("sample-files/larkmoor/brokers-reply.eml"));
const replyReader = await runReader(reply);
say(`  Reader on the reply: ${replyReader.kind}`);

const whole = { ...submission, documents: [...submission.documents, ...reply.documents] };

const corrections = [];
const approvedFacts = reader.facts.map((fact) => {
  const isFormCount =
    fact.id !== "locations_listed" &&
    /location/i.test(fact.name) &&
    /^\d+$/.test(String(fact.value).trim()) &&
    Number(fact.value) !== 14;
  if (!isFormCount) return fact;
  corrections.push({ id: fact.id, name: fact.name, source: fact.source, was: fact.value, now: "14", by: "Priya Raman", why: "Dan confirmed fourteen. The form was filled in before two hotels were added." });
  return { ...fact, value: "14", corrected: true, wasValue: fact.value };
});
corrections.forEach((c) => say(`  Correction: ${c.name} (${c.source}) ${c.was} -> ${c.now}`));

const remaining = checkRequirements(whole, approvedFacts, THIS_YEAR);
say(`  Checker again: ${remaining.length ? remaining.map((p) => p.what).join("; ") : "no problems left"}`);

say("  Rule checker");
const ruleCheck = await runRuleChecker(whole, guide, approvedFacts);
const counts = ruleCheck.rules.reduce((t, r) => ({ ...t, [r.verdict]: (t[r.verdict] ?? 0) + 1 }), {});
say(`      ${ruleCheck.rules.length} rules — ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ")}`);
ruleCheck.rules.filter((r) => r.computed && !r.agentAgreed)
  .forEach((r) => say(`      rule ${r.id}: code says "${r.verdict}", the agent said "${r.agentSaid}"`));

say("  Briefer");
const brief = await runBriefer(approvedFacts, ruleCheck.rules);
say(`      suggests: ${brief.suggestion}`);
brief.notSure.forEach((n) => say(`      not sure: ${n.about} — ${n.why}`));

// The clear-or-difficult label. Fixed rules in code, never an agent.
const sheet = whole.documents.find((d) => d.type === "xlsx");
const built = [];
for (let row = 2; row <= sheet.rowCount; row++) {
  const year = Number(sheet.cells[`D${row}`]);
  if (sheet.cells[`B${row}`] && Number.isFinite(year)) built.push(year);
}
const label = labelFile({ built }, {
  openProblems: [...new Set(remaining.map((p) => p.kind))],
  ageLimit: AGE_LIMIT,
  thisYear: THIS_YEAR,
});
say(`\nLabel: ${label.label} — ${label.reasons.join(", ")}`);

// The schedule, as code reads it. The screens show these rows and the document
// viewer shows the real page text, so the deployed app needs no files at all.
const schedule = [];
for (let row = 2; row <= sheet.rowCount; row++) {
  const address = sheet.cells[`B${row}`];
  if (!address) continue;
  schedule.push({
    row,
    address,
    state: sheet.cells[`C${row}`] ?? null,
    built: Number(sheet.cells[`D${row}`]),
    value: Number(sheet.cells[`G${row}`]),
    sprinkler: sheet.cells[`H${row}`] ?? null,
  });
}

const years = claimYears(whole, THIS_YEAR);
const claimsBefore = claimYears(submission, THIS_YEAR);

const documentText = (docs) =>
  docs.map((d) => ({
    doc: d.doc,
    type: d.type,
    pageCount: d.pageCount ?? null,
    rowCount: d.rowCount ?? null,
    pieces: d.pieces.map((piece) => ({ label: piece.label, kind: piece.kind, page: piece.page ?? null, row: piece.row ?? null, text: piece.text })),
  }));

const agents = [reader, email, replyReader, ruleCheck, brief];
const run = {
  recordedAt: new Date().toISOString(),
  provider: PROVIDER,
  model: reader.meta?.model ?? MODEL,
  note: "A real run of all five agents on the documents in sample-files/. Not sample data.",
  totals: {
    seconds: Number((agents.reduce((t, r) => t + msOf(r), 0) / 1000).toFixed(1)),
    inputTokens: agents.reduce((t, r) => t + usageOf(r).input, 0),
    outputTokens: agents.reduce((t, r) => t + usageOf(r).output, 0),
    modelCalls: agents.length,
  },
  email: { from: submission.email.from, subject: submission.email.subject, date: submission.email.date, body: submission.email.body },
  replyEmail: { from: reply.email.from, subject: reply.email.subject, date: reply.email.date, body: reply.email.body },
  documents: documentText(submission.documents),
  replyDocuments: documentText(reply.documents),
  schedule,
  claims: { before: claimsBefore, after: years },
  beforeReply: { reader, problems, email },
  afterReply: { replyReader, corrections, approvedFacts, remaining, ruleCheck, brief, label },
};
await mkdir("data/runs", { recursive: true });
await writeFile("data/runs/larkmoor.json", JSON.stringify(run, null, 2));
say(`\nSaved data/runs/larkmoor.json — ${run.totals.modelCalls} model calls, ${run.totals.seconds}s, ${run.totals.inputTokens} in / ${run.totals.outputTokens} out`);
