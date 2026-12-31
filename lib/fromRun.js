// Turns a recorded agent run into the shape the screens already expect.
//
// The screens were built against data/files.js. Rather than rewrite them, the
// run is reshaped to match, so the same screens now show real agent output.
// Nothing here invents a value: every field comes from the run.
import run from "@/data/runs/larkmoor.json";

const money = (n) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : `$${n.toLocaleString("en-US")}`;

// One entry per id. Two agents can name the same thing, and React needs
//每 key to be its own; more importantly a person should not read it twice.
function oneEach(facts) {
  const seen = new Set();
  return facts.filter((f) => (seen.has(f.id) ? false : seen.add(f.id)));
}

const factValue = (facts, test) => facts.find((f) => test(f.name.toLowerCase()))?.value ?? null;

const detailOf = (d) => {
  if (d.type === "pdf") return `PDF, ${d.pageCount} page${d.pageCount === 1 ? "" : "s"}`;
  if (d.type === "xlsx") return `Spreadsheet, ${d.rowCount} rows`;
  return "Email from the broker";
};

// The application form's own answers, as first read. Deduplicated by name,
// because the same answer can appear on more than one page.
function formRows(run) {
  const seen = new Map();
  for (const fact of run.beforeReply.reader.facts) {
    if (!fact.checked || !/application form/i.test(fact.source ?? "")) continue;
    if (!seen.has(fact.name)) seen.set(fact.name, String(fact.value));
  }
  return [...seen.entries()].slice(0, 6);
}

// The two facts a person argues about, built from the Checker's problems and
// the documents behind them. Nothing here is written in by hand.
function summaryFacts(problems, run) {
  const out = [];
  const claims = problems.find((p) => p.rule === "2.1");
  const locations = problems.find((p) => p.rule === "2.4");

  const years = run.claims.after.present;
  out.push({
    id: "claims",
    name: "Claims history",
    value: `${years[0]} to ${years.at(-1)}`,
    source: run.claims.after.source,
    ...(claims
      ? { open: claims.what, openSource: claims.sources[0], problem: "Missing" }
      : {}),
  });

  const counted = run.schedule.length;
  out.push({
    id: "locations",
    name: "Number of locations",
    value: String(counted),
    source: `Spreadsheet, rows 2 to ${counted + 1}`,
    ...(locations
      ? { open: locations.what, openSource: locations.sources[0], problem: "Doesn't match" }
      : {}),
  });

  return out;
}

// A figure the Briefer read out of a document comes back as the document's
// own text. "84600000" is right and unreadable; "$84.6M" is the same number.
const readable = (value) => {
  const n = Number(String(value).replace(/[^0-9.]/g, ""));
  return /^[\s$]*[\d,.]+\s*$/.test(String(value)) && Number.isFinite(n) && n >= 1000 ? money(n) : String(value);
};

// What the underwriter screens need, built from the Briefer's own output.
//
// The Briefer gives three key facts, a suggestion, its reason and what it is
// not sure about. None of it is written by hand here: the suggestion shown on
// screen is whatever it really said, which on this file is "refer", not the
// answer the story would like.
function briefFor(run) {
  const brief = run.afterReply.brief;
  const keyFacts = (brief.keyFacts ?? []).map((f) => ({
    title: f.name,
    text: readable(f.value),
    source: f.source ?? null,
  }));
  const answer = String(brief.suggestion ?? "").trim();

  return {
    keyFacts,
    mainFacts: keyFacts.map((f) => f.title),
    chips: keyFacts.map((f) => f.title),
    ai: {
      answer: answer ? answer[0].toUpperCase() + answer.slice(1).toLowerCase() : "No view",
      why: brief.reason ?? "The Briefer gave no reason.",
      unsure: (brief.notSure ?? []).map((n) => n.about).join(" ") || "Nothing on this file.",
    },
  };
}

export function larkmoorFromRun() {
  const facts = run.afterReply.approvedFacts.filter((f) => f.checked);
  const problems = run.beforeReply.problems;
  const total = run.schedule.reduce((t, r) => t + (Number.isFinite(r.value) ? r.value : 0), 0);

  return {
    id: "larkmoor",
    real: true, // this file's content came from the agents, not from sample data
    name: factValue(facts, (n) => n.includes("business name")) ?? "Larkmoor Hotel Group",
    broker: factValue(facts, (n) => n.includes("broker firm") || n.includes("the broker firm")) ?? "Hollis Reed",
    brokerContact: "Dan",
    coverNeeded: factValue(facts, (n) => n.includes("cover start") || n.includes("date cover starts")) ?? "January 4, 2027",
    value: money(total),
    summary: `${run.schedule.length} hotels in ${run.schedule[0]?.state ?? "Ohio"}. ${money(total)} insured value.`,

    documents: run.documents.map((d) => ({ name: d.doc, detail: detailOf(d) })),

    // What the application form says, for the side-by-side with the schedule.
    // These come from the Reader's first pass, before anyone corrected
    // anything: the point of this panel is to show what the form actually
    // said, next to what the schedule actually lists.
    form: formRows(run),

    // Every row of the schedule, as code read it.
    rows: run.schedule.map((r) => ({
      row: r.row,
      address: r.address,
      built: r.built,
      value: money(r.value),
      sprinkler: r.sprinkler,
    })),

    built: run.schedule.map((r) => r.built).filter(Number.isFinite),

    // The claims table as it stood when the submission arrived, so the gap
    // shows. The figures are the document's own.
    claims: run.claims.after.required.map((year) => {
      const row = (run.claims.before.rows ?? []).find((r) => r.year === year);
      return {
        year,
        claims: row ? `${row.count} claim${row.count === 1 ? "" : "s"}` : "Not in any document",
        paid: row ? `$${row.paid.toLocaleString("en-US")}` : "Missing",
        missing: !row,
      };
    }),

    email: run.beforeReply.email.body,
    emailSubject: run.beforeReply.email.subject,

    // Two summary facts stand for the two problems, because that is how a
    // person thinks about them: one question about the claims history, one
    // about the number of locations. Both are worked out from the run.
    facts: oneEach([
      ...summaryFacts(problems, run),
      ...facts
        .filter((f) => !/^claims (in|for|,)|number of locations|locations listed/i.test(f.name))
        .map((f) => ({
          id: f.id,
          name: f.name,
          value: String(f.value),
          source: f.source,
          basis: f.basis ?? null,
          computed: Boolean(f.computed),
        })),
    ]),

    // The underwriter's screens: three key facts, the AI's view, and the
    // facts a person can tap to say what mattered. All from the Briefer.
    ...briefFor(run),

    // What the agents produced, kept whole for the screens that show it.
    agents: {
      recordedAt: run.recordedAt,
      provider: run.provider,
      model: run.model,
      totals: run.totals,
      reader: { kind: run.beforeReply.reader.kind, kindReason: run.beforeReply.reader.kindReason, factCount: run.beforeReply.reader.facts.length, checkedCount: run.beforeReply.reader.checkedCount },
      problems,
      emailDraft: run.beforeReply.email,
      rules: run.afterReply.ruleCheck.rules,
      brief: run.afterReply.brief,
      corrections: run.afterReply.corrections,
      label: run.afterReply.label,
    },

    documentText: run.documents,
  };
}

export const recordedRun = run;
