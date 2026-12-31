// A saved submission, turned into the shape the file screens read.
//
// These guard the join between the database and the screens: the schedule
// rows, the claims table and the facts all come out of what was stored, and a
// row stored before the document text was kept must not bring a screen down.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileFromSubmission, progressFromSubmission } from "./fileFromSubmission.js";

// A submission shaped like one the agents really saved, kept small.
const saved = ({ documents, runs = [], ...rest } = {}) => ({
  id: "0d1e2f34-0000-4000-8000-000000000000",
  received_at: "2026-12-29T14:12:00.000Z",
  from_address: "Dan Hollis <dan@hollisreed.example>",
  subject: "New submission: Larkmoor Hotel Group",
  business: "Larkmoor Hotel Group",
  simulated: false,
  documents: documents ?? [],
  agent_runs: runs,
  ...rest,
});

const sheet = {
  doc: "Spreadsheet",
  type: "xlsx",
  rowCount: 4,
  headers: { B: "Address", C: "State", D: "Year built", G: "Insured value" },
  cells: {
    B2: "5 Millrace Street, Columbus", C2: "Ohio", D2: "2021", G2: "7200000",
    B3: "412 Marlow Street, Dayton", C3: "Ohio", D3: "1966", G3: "5800000",
    B4: "Total", G4: "13000000",
  },
  pieces: [{ label: "Spreadsheet, row 2", text: "" }],
};

const claims = {
  doc: "Claims history",
  type: "pdf",
  pageCount: 1,
  pieces: [{ label: "Claims history, page 1", text: "2021 1 storm damage $32,000\n2023 0 none $0\n2024 1 kitchen fire $168,000\n2025 1 guest injury $12,000" }],
};

const readerRun = (facts) => ({ agent: "reader", result: { kind: "New submission", facts, checkedCount: facts.length } });

test("the schedule's own rows become the file's rows, without the total", () => {
  const file = fileFromSubmission(saved({ documents: [sheet] }));
  assert.equal(file.rows.length, 2);
  assert.deepEqual(file.rows.map((r) => r.row), [2, 3]);
  assert.equal(file.rows[1].address, "412 Marlow Street, Dayton");
  assert.deepEqual(file.built, [2021, 1966]);
});

test("a year the claims document does not cover is shown as missing", () => {
  const file = fileFromSubmission(saved({ documents: [claims] }), { thisYear: 2026 });
  const byYear = Object.fromEntries(file.claims.map((c) => [c.year, c]));
  assert.equal(byYear[2022].missing, true);
  assert.equal(byYear[2021].missing, false);
  assert.equal(file.claims.length, 5);
});

test("two facts never share an id, however the agent answered", () => {
  const twice = [
    { id: "sprinklers", name: "Buildings with sprinklers", value: "All 2", source: "Spreadsheet, column H", checked: true },
    { id: "sprinklers", name: "Sprinklers everywhere", value: "Yes", source: "Application form, page 4", checked: true },
  ];
  const file = fileFromSubmission(saved({ documents: [sheet], runs: [readerRun(twice)] }));
  const ids = file.facts.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("problems raised by one rule are told apart", () => {
  const runs = [
    readerRun([]),
    { agent: "checker", result: { problems: [
      { rule: "2.3", kind: "missing", title: "Details missing for one", what: "a", sources: ["Spreadsheet, row 2"] },
      { rule: "2.3", kind: "missing", title: "Details missing for another", what: "b", sources: ["Spreadsheet, row 3"] },
    ] } },
  ];
  const file = fileFromSubmission(saved({ documents: [sheet], runs }));
  const ids = file.facts.slice(0, 2).map((f) => f.id);
  assert.equal(new Set(ids).size, 2);
});

test("a submission stored without its document text still opens", () => {
  const thin = [{ doc: "Spreadsheet", type: "xlsx", rowCount: 16 }, { doc: "Claims history", type: "pdf", pageCount: 2 }];
  const file = fileFromSubmission(saved({ documents: thin, runs: [readerRun([])] }));
  assert.equal(file.rows.length, 0);
  assert.equal(file.documents.length, 2);
  assert.equal(file.claims.every((c) => c.missing), true);
});

test("a file with problems opens at the check stage, one without at the facts", () => {
  const withProblems = fileFromSubmission(saved({
    documents: [sheet],
    runs: [readerRun([]), { agent: "checker", result: { problems: [{ rule: "2.1", kind: "missing", title: "x", what: "y", sources: [] }] } }],
  }));
  assert.equal(progressFromSubmission(withProblems).stage, "check");

  const clean = fileFromSubmission(saved({ documents: [sheet], runs: [readerRun([]), { agent: "checker", result: { problems: [] } }] }));
  assert.equal(progressFromSubmission(clean).stage, "facts");
});
