// The Checker's fixed rules, tested against the real Larkmoor documents.
// The last test is the important one: with the two problems fixed, the rules
// must find nothing. That shows the answers are not written into the code.
import { test } from "node:test";
import assert from "node:assert";
import { readFile } from "node:fs/promises";
import { readSubmission } from "../read/submission.js";
import { countedFacts, claimYears } from "./counted.js";
import { checkRequirements } from "./requirements.js";

const THIS_YEAR = 2026;

// The facts the Reader produces that these rules depend on. Kept small on
// purpose: the rules must work from facts, whoever produced them.
const readFacts = [
  { id: "locations_form", name: "Number of locations", value: "12", source: "Application form, page 2", checked: true },
  { id: "signed", name: "Whether the form is signed", value: "Signed", source: "Application form, page 6", checked: true },
  { id: "claims_2021", name: "Claims in 2021", value: "1 Storm damage $32,000", source: "Claims history, page 1", checked: true },
  { id: "claims_2023", name: "Claims in 2023", value: "0 None $0", source: "Claims history, page 1", checked: true },
  { id: "claims_2024", name: "Claims in 2024", value: "1 Kitchen fire $168,000", source: "Claims history, page 1", checked: true },
  { id: "claims_2025", name: "Claims in 2025", value: "1 Guest injury $12,000", source: "Claims history, page 1", checked: true },
];

async function larkmoor() {
  const submission = await readSubmission(await readFile("sample-files/larkmoor/covering-note.eml"));
  return { submission, counted: countedFacts(submission, THIS_YEAR) };
}

test("the claims history is missing 2022", async () => {
  const { submission, counted } = await larkmoor();
  const problems = checkRequirements(submission, [...counted, ...readFacts], THIS_YEAR);
  const found = problems.find((p) => p.rule === "2.1");
  assert.ok(found, "expected a problem for rule 2.1");
  assert.match(found.what, /2022/);
  assert.equal(found.kind, "missing");
});

test("the form says 12 locations and the schedule lists 14", async () => {
  const { submission, counted } = await larkmoor();
  const problems = checkRequirements(submission, [...counted, ...readFacts], THIS_YEAR);
  const found = problems.find((p) => p.rule === "2.4");
  assert.ok(found, "expected a problem for rule 2.4");
  assert.match(found.what, /12/);
  assert.match(found.what, /14/);
  assert.equal(found.kind, "conflicting");
});

test("no other requirement is reported as a problem", async () => {
  const { submission, counted } = await larkmoor();
  const problems = checkRequirements(submission, [...counted, ...readFacts], THIS_YEAR);
  assert.deepEqual(problems.map((p) => p.rule).sort(), ["2.1", "2.4"]);
});

test("with the broker's revised claims history and the count corrected, the rules find nothing", async () => {
  // This is the check that shows the answers are not written into the code.
  // Nothing here tells the rules what to find: the missing year is fixed by a
  // real document, and the count by a correction a person made.
  const { submission, counted } = await larkmoor();
  const reply = await readSubmission(await readFile("sample-files/larkmoor/brokers-reply.eml"));

  // The file now holds both claims documents, the original and the revised one.
  const withReply = {
    ...submission,
    documents: [...submission.documents, ...reply.documents],
  };

  // Priya corrected the location count on the form from 12 to 14.
  const corrected = [
    ...counted,
    ...readFacts.map((f) => (f.id === "locations_form" ? { ...f, value: "14" } : f)),
  ];

  assert.deepEqual(checkRequirements(withReply, corrected, THIS_YEAR), []);
});

test("the revised claims history really does add 2022", async () => {
  const reply = await readSubmission(await readFile("sample-files/larkmoor/brokers-reply.eml"));
  const years = claimYears(reply, THIS_YEAR);
  assert.deepEqual(years.present, [2021, 2022, 2023, 2024, 2025]);
  assert.deepEqual(years.missing, []);
});
