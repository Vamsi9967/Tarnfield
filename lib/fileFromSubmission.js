// Turns a saved submission into the shape the file screens expect.
//
// The screens were built against data/files.js, and lib/fromRun.js already
// reshapes one recorded run into that shape. This does the same job for a
// submission the agents really read and the database really holds, so a file
// that arrived five minutes ago opens on the same screens as the demo one.
//
// Nothing here invents a value. Every field comes from the stored documents,
// the Reader's facts or the Checker's problems. Where the documents do not
// say, the field is left out and the screen says so.
import { claimYears } from "./agents/counted.js";
import { isTotalRow } from "./read/xlsx.js";
import { THIS_YEAR } from "../data/files.js";

const money = (n) =>
  !Number.isFinite(n)
    ? null
    : n >= 1e6
      ? `$${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`
      : `$${n.toLocaleString("en-US")}`;

const findColumn = (headers, word) =>
  Object.keys(headers ?? {}).find((col) => headers[col].toLowerCase().includes(word)) ?? null;

const detailOf = (d) => {
  if (d.type === "pdf") return `PDF, ${d.pageCount ?? d.pieces?.length ?? 0} page${d.pageCount === 1 ? "" : "s"}`;
  if (d.type === "xlsx") return `Spreadsheet, ${d.rowCount ?? d.pieces?.length ?? 0} rows`;
  return "Email from the broker";
};

// Every location in the schedule, read out of the spreadsheet's own cells.
// The same walk countedFacts does, because a row is a row.
function scheduleRows(documents) {
  const sheet = documents.find((d) => d.type === "xlsx");
  if (!sheet?.cells) return [];

  const address = findColumn(sheet.headers, "address");
  const built = findColumn(sheet.headers, "year");
  const value = findColumn(sheet.headers, "value");
  const sprinkler = findColumn(sheet.headers, "sprinkler");
  if (!address) return [];

  const rows = [];
  for (let row = 2; row <= (sheet.rowCount ?? 0); row++) {
    const where = sheet.cells[`${address}${row}`];
    if (!where || isTotalRow(sheet, row)) continue;
    rows.push({
      row,
      address: where,
      built: built ? Number(sheet.cells[`${built}${row}`]) : NaN,
      amount: value ? Number(sheet.cells[`${value}${row}`]) : NaN,
      sprinkler: sprinkler ? sheet.cells[`${sprinkler}${row}`] : null,
    });
  }
  return rows;
}

// What the application form itself answered, for the side-by-side. Taken from
// the Reader's facts, which carry the page each answer came from.
function formRows(facts) {
  const seen = new Map();
  for (const fact of facts) {
    if (!/application form/i.test(fact.source ?? "")) continue;
    if (fact.value === "Not found") continue;
    if (!seen.has(fact.name)) seen.set(fact.name, String(fact.value));
  }
  return [...seen.entries()].slice(0, 6);
}

const valueOf = (facts, test) => facts.find((f) => test(f.name.toLowerCase()))?.value ?? null;

// One entry per id. An agent can answer the same question twice, and a person
// should not read it twice - nor can React tell two of them apart. The first
// one wins, because counted facts are put ahead of read ones.
function oneEach(facts) {
  const seen = new Set();
  return facts.filter((f) => (seen.has(f.id) ? false : seen.add(f.id)));
}

// A problem the Checker found, said the way the fact list says it.
const problemFacts = (problems) =>
  problems.map((p, i) => ({
    // Not the rule number: one rule can raise several problems on one file,
    // and two facts sharing an id would quietly drop one of them.
    id: p.id ?? `${p.rule}-${i + 1}`,
    name: p.title,
    value: "Still open",
    source: p.sources?.[0] ?? null,
    open: p.what,
    openSource: p.sources?.[0] ?? null,
    problem: p.kind === "conflicting" ? "Doesn't match" : "Missing",
  }));

export function fileFromSubmission(row, { thisYear = THIS_YEAR } = {}) {
  const runs = row.agent_runs ?? [];
  const resultOf = (agent) => runs.find((r) => r.agent === agent)?.result ?? null;

  const reader = resultOf("reader");
  const checker = resultOf("checker");
  const email = resultOf("email");
  const rules = resultOf("rules")?.rules ?? resultOf("rules")?.ruleCheck?.rules ?? [];
  const brief = resultOf("brief")?.brief ?? resultOf("brief") ?? null;

  const documents = row.documents ?? [];
  // Submissions stored before the document text was kept hold only each
  // document's name and size. Those cannot be re-read, so the screens show
  // what the agents said about them and nothing is invented to fill the gap.
  const readable = documents.filter((d) => Array.isArray(d.pieces));
  const facts = (reader?.facts ?? []).filter((f) => f.value !== undefined);
  const problems = checker?.problems ?? [];

  const schedule = scheduleRows(readable);
  const claims = claimYears({ documents: readable }, thisYear);

  const added = schedule.reduce((t, r) => (Number.isFinite(r.amount) ? t + r.amount : t), 0);
  const stated = Number(String(valueOf(facts, (n) => n.includes("as the schedule states it")) ?? "").replace(/[^\d.]/g, ""));
  const total = Number.isFinite(stated) && stated > 0 ? stated : added;

  const broker =
    valueOf(facts, (n) => n.includes("broker firm") || n === "broker") ??
    String(row.from_address ?? "").replace(/^.*<|>.*$/g, "") ??
    null;
  const coverNeeded = valueOf(facts, (n) => n.includes("cover start") || n.includes("cover wanted from")) ?? null;
  const state = valueOf(facts, (n) => n === "state" || n.includes("state the")) ?? null;

  const where = state ? ` in ${state}` : "";
  const summary = schedule.length
    ? `${schedule.length} location${schedule.length === 1 ? "" : "s"}${where}.${total ? ` ${money(total)} insured value.` : ""}`
    : "The schedule could not be read.";

  return {
    id: row.id,
    real: true,
    // This file came out of the database, not out of data/files.js.
    live: true,
    // True only where the email itself was a stand-in. What the agents read
    // in its documents is real either way.
    simulated: Boolean(row.simulated),

    name: row.business ?? valueOf(facts, (n) => n.includes("business name")) ?? row.subject ?? "Unnamed submission",
    broker,
    brokerContact: valueOf(facts, (n) => n.includes("broker contact")) ?? null,
    coverNeeded,
    value: money(total),
    summary,

    documents: documents.map((d) => ({ name: d.doc, detail: detailOf(d) })),
    form: formRows(facts),

    rows: schedule.map((r) => ({
      row: r.row,
      address: r.address,
      built: Number.isFinite(r.built) ? r.built : "Not found",
      value: money(r.amount) ?? "Not found",
      sprinkler: r.sprinkler,
    })),

    built: schedule.map((r) => r.built).filter(Number.isFinite),

    claims: claims.required.map((year) => {
      const found = claims.rows.find((r) => r.year === year);
      return {
        year,
        claims: found ? `${found.count} claim${found.count === 1 ? "" : "s"}` : "Not in any document",
        paid: found ? `$${found.paid.toLocaleString("en-US")}` : "Missing",
        missing: !found,
      };
    }),

    email: readable.find((d) => d.type === "email")?.pieces?.[0]?.text ?? "",
    emailSubject: row.subject ?? null,

    facts: oneEach([
      ...problemFacts(problems),
      ...facts.map((f) => ({
        id: f.id,
        name: f.name,
        value: String(f.value),
        source: f.source ?? null,
        basis: f.basis ?? null,
        computed: Boolean(f.computed),
      })),
    ]),

    factCount: facts.length,

    agents: {
      receivedAt: row.received_at,
      reader: reader
        ? {
            kind: reader.kind ?? row.kind,
            kindReason: reader.kindReason ?? row.kind_reason,
            factCount: facts.length,
            checkedCount: facts.filter((f) => f.checked).length,
          }
        : null,
      problems,
      emailDraft: email?.email ?? email ?? null,
      // Empty until the Rule checker has run on this file. The screens fall
      // back to the Checker's own wording when a rule is not here.
      rules,
      brief,
      label: null,
    },

    documentText: documents,
  };
}

// What the screens remember about a file, for one that has just been loaded.
export function progressFromSubmission(data) {
  const open = data.agents.problems ?? [];
  const when = data.agents.receivedAt
    ? new Date(data.agents.receivedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : "";

  return {
    stage: open.length ? "check" : "facts",
    checked: [],
    corrections: {},
    email: data.agents.emailDraft?.body ?? data.agents.emailDraft ?? "",
    events: [
      [when, "Broker", `${data.broker ?? "The broker"} sent the submission.`],
      [when, "Agents", `Read ${data.documents.length} documents and found ${open.length} problem${open.length === 1 ? "" : "s"}.`],
    ],
  };
}
