// The Rule checker. Runs after the assistant approves the facts.
//
// Two halves, on purpose:
//   The agent READS the appetite guide. Nothing about the guide is written
//   into this file, so changing the PDF changes the rules.
//   Code CHECKS the arithmetic. Ages, totals and counts are worked out here,
//   and where the agent disagrees with the arithmetic, the arithmetic wins and
//   we say so.
import { z } from "zod";
import { ask, asPrompt, sourceList } from "./model.js";
import { THIS_YEAR } from "../../data/files.js";
import { claimYears } from "./counted.js";
import { isTotalRow } from "../read/xlsx.js";

const VERDICTS = ["inside", "on the limit", "outside", "can't tell"];

const Rule = z.object({
  id: z.string().describe('The rule number as the guide writes it, such as "4.2".'),
  text: z.string().describe("What the rule accepts, in one short sentence."),
  verdict: z.enum(VERDICTS),
  why: z.string().describe("One short sentence a person can check against the facts."),
  source: z.string().describe("The source this rule is written in, from the list of sources."),
});

const RuleCheckerOutput = z.object({ rules: z.array(Rule) });

const SYSTEM = `You compare a submission's approved facts with Tarnfield's appetite guide.

Read every rule in the guide. For each one, say whether the submission is
inside it, on the limit of it, outside it, or whether you cannot tell.

- "on the limit" means the submission exactly meets the most the rule allows.
- "can't tell" means the facts do not say. Use it whenever a rule needs
  something the facts do not cover. Never guess, and never assume a rule is
  met because nothing says otherwise.
- Work rule by rule, in the order the guide gives them. Do not skip a rule and
  do not invent one.
- The source of a rule is the guide page it is written on.`;

// ---- the arithmetic, done here and not by the agent -------------------------
// The agent reads the guide. These work out the answers code can be sure of.
// Each returns a verdict and a basis a person can check by hand.

const money = (text) => {
  const m = String(text).match(/\$\s*([\d.,]+)\s*(million|billion|m\b|bn\b)?/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const scale = /^(million|m)$/i.test(m[2] ?? "") ? 1e6 : /^(billion|bn)$/i.test(m[2] ?? "") ? 1e9 : 1;
  return n * scale;
};

const asNumber = (value) => {
  const digits = String(value ?? "").replace(/[^0-9]/g, "");
  return digits ? Number(digits) : null;
};

const factNumber = (facts, id) => {
  const fact = facts.find((f) => f.id === id);
  return fact ? asNumber(fact.value) : null;
};

const within = (value, limit) =>
  value > limit ? "outside" : value === limit ? "on the limit" : "inside";

// Every row of the schedule, as code sees it.
function rows(submission) {
  const sheet = submission.documents.find((d) => d.type === "xlsx");
  if (!sheet) return { sheet: null, list: [] };
  const list = [];
  for (let row = 2; row <= sheet.rowCount; row++) {
    const address = sheet.cells[`B${row}`];
    if (!address || isTotalRow(sheet, row)) continue;
    list.push({
      row,
      address,
      built: Number(sheet.cells[`D${row}`]),
      value: Number(sheet.cells[`G${row}`]),
      state: sheet.cells[`C${row}`],
      sprinkler: sheet.cells[`H${row}`],
    });
  }
  return { sheet, list };
}

// Which rule is this? Decided from the rule's own words, which the agent read
// out of the guide, so nothing here names a rule number.
export function computeVerdict(rule, submission, facts) {
  const text = rule.text.toLowerCase();
  const { sheet, list } = rows(submission);

  // An age limit.
  if (/\byears old\b|\bage\b/.test(text)) {
    const limit = Number((text.match(/(\d+)\s*years old/) ?? [])[1]);
    const built = list.filter((r) => Number.isFinite(r.built));
    if (Number.isFinite(limit) && built.length) {
      const oldest = built.reduce((a, b) => (a.built <= b.built ? a : b));
      const age = THIS_YEAR - oldest.built;
      const verdict = within(age, limit);
      const basis = `The oldest building we know the age of, ${oldest.address}, was built in ${oldest.built}, so it is ${age}. The rule allows ${limit}.`;
      const unknown = list.length - built.length;

      // Every year is known, so this is the answer.
      if (!unknown) return { verdict, basis };

      // Some years are missing. A building already past the limit settles it
      // whatever those turn out to be, so say so. Otherwise an unknown year
      // could be older than any we can see, and the honest answer is that we
      // cannot tell yet.
      if (verdict === "outside") {
        return { verdict, basis: `${basis} ${unknown} other ${unknown === 1 ? "row has" : "rows have"} no year built, but that cannot change this.` };
      }
      return {
        verdict: "can't tell",
        basis: `${basis} But ${unknown} ${unknown === 1 ? "row has" : "rows have"} no year built, so a building could be older.`,
      };
    }
  }

  // A cap on the total insured value.
  if (/total insured value|insured value up to/.test(text)) {
    const cap = money(text);
    const total = factNumber(facts, "value_added_up") ?? factNumber(facts, "value_stated");
    if (cap && total !== null) {
      return {
        verdict: within(total, cap),
        basis: `The insured values add up to $${total.toLocaleString("en-US")}. The rule allows $${cap.toLocaleString("en-US")}.`,
      };
    }
  }

  // Every location needs an address, a year built and an insured value.
  if (/address/.test(text) && /year built/.test(text) && /insured value/.test(text) && sheet) {
    const gaps = list.filter((r) => !Number.isFinite(r.built) || !Number.isFinite(r.value));
    return {
      verdict: gaps.length ? "outside" : "inside",
      basis: gaps.length
        ? `${gaps.length} of ${list.length} rows are missing the year built or the insured value.`
        : `All ${list.length} rows give an address, a year built and an insured value.`,
    };
  }

  // The same number of locations in every document.
  if (/number of locations/.test(text) && /every document|same/.test(text)) {
    const counted = list.length;
    const stated = facts.filter(
      (f) => f.id !== "locations_listed" && /location/i.test(f.name) && /^\d+$/.test(String(f.value).trim()) && f.checked
    );
    if (counted && stated.length) {
      const disagrees = stated.filter((f) => Number(f.value) !== counted);
      return {
        verdict: disagrees.length ? "outside" : "inside",
        basis: disagrees.length
          ? `The schedule lists ${counted}. ${disagrees.map((f) => `${f.source} says ${f.value}`).join(". ")}.`
          : `Every document gives ${counted}.`,
      };
    }
  }

  // Claims history must cover the last five full years, every year shown.
  if (/five full years/.test(text) && /(each|every) year|year must be shown|shown/.test(text)) {
    const c = claimYears(submission, THIS_YEAR);
    if (c.required.length) {
      return {
        verdict: c.missing.length ? "outside" : "inside",
        basis: c.missing.length
          ? `The documents cover ${c.present.join(", ")}. ${c.missing.join(", ")} ${c.missing.length === 1 ? "is" : "are"} not shown.`
          : `The documents cover ${c.present.join(", ")}, which is every year the rule asks for.`,
      };
    }
  }

  // A cap on the number of claims.
  if (/no more than\s*\d+\s*claims/.test(text)) {
    const cap = Number((text.match(/no more than\s*(\d+)\s*claims/) ?? [])[1]);
    const c = claimYears(submission, THIS_YEAR);
    if (Number.isFinite(cap) && c.present.length) {
      return {
        verdict: within(c.count, cap),
        basis: `${c.count} claims across the ${c.present.length} years the document covers. The rule allows ${cap}.`,
      };
    }
  }

  // A cap on what was paid out.
  if (/paid/.test(text) && /no more than/.test(text)) {
    const cap = money(text);
    const c = claimYears(submission, THIS_YEAR);
    if (cap && c.present.length) {
      return {
        verdict: within(c.paid, cap),
        basis: `$${c.paid.toLocaleString("en-US")} paid across the ${c.present.length} years the document covers. The rule allows $${cap.toLocaleString("en-US")}.`,
      };
    }
  }

  // The states Tarnfield writes business in.
  if (/\bstates?\b/.test(text) || /ohio/.test(text)) {
    const named = (rule.text.match(/\b(Ohio|Indiana|Michigan|Kentucky|Pennsylvania|[A-Z][a-z]+)\b/g) ?? []).map((s) => s.toLowerCase());
    const found = [...new Set(list.map((r) => String(r.state ?? "").toLowerCase()).filter(Boolean))];
    if (found.length && named.length) {
      const outside = found.filter((s) => !named.includes(s));
      return {
        verdict: outside.length ? "outside" : "inside",
        basis: outside.length
          ? `${outside.join(", ")} is not in the rule's list.`
          : `Every location is in ${found.join(", ")}, which the rule allows.`,
      };
    }
  }

  return null;
}

export async function runRuleChecker(submission, guide, facts) {
  const factLines = facts
    .filter((f) => f.checked)
    .map((f) => `- ${f.name}: ${f.value} (${f.source})`)
    .join("\n");

  const result = await ask({
    agent: "Rule checker",
    system: SYSTEM,
    prompt: `The appetite guide:\n\n${asPrompt(guide.pieces)}\n\nThe sources you may name:\n${sourceList(guide.pieces)}\n\nThe approved facts:\n${factLines}`,
    schema: RuleCheckerOutput,
  });

  // Check the agent's arithmetic wherever we can work it out ourselves.
  // Where code and agent disagree, code wins, and we keep both so a person
  // can see what happened.
  const rules = result.data.rules.map((rule) => {
    const checked = computeVerdict(rule, submission, facts);
    if (!checked) return { ...rule, computed: false };
    if (checked.verdict === rule.verdict) {
      return { ...rule, ...checked, computed: true, agentAgreed: true };
    }
    return { ...rule, ...checked, computed: true, agentAgreed: false, agentSaid: rule.verdict };
  });

  return { rules, model: result.model, provider: result.provider, ms: result.ms, usage: result.usage };
}
