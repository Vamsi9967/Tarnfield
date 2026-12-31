// A second submission the agents had never seen. Larkmoor's shape hid several
// bugs: its total row was labelled in the first column, every row had a year
// built, and its form and schedule disagreed. Brightwater is the opposite on
// all three, so these tests keep that cover.
import { test } from "node:test";
import assert from "node:assert";
import { readFile } from "node:fs/promises";
import { readSubmission } from "../read/submission.js";
import { checkRequirements } from "./requirements.js";
import { computeVerdict } from "./rule-checker.js";
import { countedFacts } from "./counted.js";

const THIS_YEAR = 2026;
const load = () => readFile("sample-files/brightwater/covering-note.eml").then(readSubmission);
const AGE_RULE = {
  id: "4.2",
  text: "Buildings up to 60 years old. Exactly 60 is accepted. Age is the current year minus the year built.",
};

test("the total row is not counted as a location", async () => {
  const counted = countedFacts(await load(), THIS_YEAR);
  const listed = counted.find((f) => f.id === "locations_listed");
  assert.equal(listed.value, "7", "the schedule has 7 clinics and a total row");

  const added = counted.find((f) => f.id === "value_added_up");
  assert.match(added.value, /26,600,000/, "the total must not be added to itself");
});

test("the two rows with no year built are reported, and the total row is not", async () => {
  const problems = checkRequirements(await load(), [], THIS_YEAR);
  const gaps = problems.filter((p) => p.rule === "2.3");
  assert.equal(gaps.length, 2);
  assert.ok(gaps.every((p) => /Sumner|Fallbrook/.test(p.what)), gaps.map((p) => p.what).join(" | "));
});

test("2023 is missing from the claims history", async () => {
  const problems = checkRequirements(await load(), [], THIS_YEAR);
  const claims = problems.filter((p) => p.rule === "2.1");
  assert.equal(claims.length, 1);
  assert.match(claims[0].what, /2023/);
  assert.doesNotMatch(claims[0].what, /2021|2022|2024|2025/, "only 2023 is absent");
});

test("no conflict is reported when the documents agree", async () => {
  const problems = checkRequirements(await load(), [], THIS_YEAR);
  assert.equal(problems.filter((p) => p.kind === "conflicting").length, 0,
    "the form says 7 and the schedule lists 7");
});

test("a building past the age limit is outside it even when other years are missing", async () => {
  const verdict = computeVerdict(AGE_RULE, await load(), []);
  assert.equal(verdict.verdict, "outside");
  assert.match(verdict.basis, /1958/);
});

test("a missing year means we cannot tell, when nothing known breaks the rule", async () => {
  const submission = await load();
  const sheet = submission.documents.find((d) => d.type === "xlsx");
  delete sheet.cells.D5; // the 1958 clinic. Now nothing known is over the limit.
  const verdict = computeVerdict(AGE_RULE, submission, []);
  assert.equal(verdict.verdict, "can't tell");
  assert.match(verdict.basis, /no year built/);
});

test("Larkmoor is unchanged: 14 locations, and on the limit", async () => {
  const submission = await readSubmission(await readFile("sample-files/larkmoor/covering-note.eml"));
  const counted = countedFacts(submission, THIS_YEAR);
  assert.equal(counted.find((f) => f.id === "locations_listed").value, "14");
  assert.equal(computeVerdict(AGE_RULE, submission, []).verdict, "on the limit");
});
