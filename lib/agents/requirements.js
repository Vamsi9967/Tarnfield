// The four things a submission must include, from the appetite guide, section 2.
// These are decided in code, not by an agent, because each one is a count, a
// comparison or a presence test. A person can re-check every answer by hand.
//
// The agent's job in the Checker is the part code cannot do: reading the
// documents for disagreements nobody wrote a rule for.
import { claimYears } from "./counted.js";
import { isTotalRow } from "../read/xlsx.js";

// "2022", "2021 and 2022", "2021, 2022 and 2023". One missing year reads as a
// gap; five read as no claims history at all, and the words should say so.
const listOf = (items) => {
  const all = items.map(String);
  if (all.length <= 1) return all.join("");
  return `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`;
};

const value = (facts, test) =>
  facts.find((f) => test(f.name.toLowerCase()) && f.checked && f.value !== "Not found");

export function checkRequirements(submission, facts, thisYear) {
  const problems = [];
  const sheet = submission.documents.find((d) => d.type === "xlsx");

  // 2.1 Claims history for the last five full years, with every year shown.
  const years = claimYears(submission, thisYear);
  if (years.missing.length) {
    const claimsFact = value(facts, (n) => n.includes("claim"));
    problems.push({
      rule: "2.1",
      kind: "missing",
      title:
        years.missing.length === years.required.length
          ? "No claims history at all"
          : `Claims history for ${listOf(years.missing)}`,
      what: `The claims history does not cover ${years.missing.join(", ")}.`,
      detail: `The guide asks for the last five full years, ${years.required[0]} to ${years.required.at(-1)}. The document covers ${years.present.join(", ")}.`,
      sources: [years.source ?? claimsFact?.source ?? "Claims history, page 1"],
      foundBy: "rule",
    });
  }

  // 2.2 A signed application form.
  // Read from the form itself. This used to look for a fact whose name
  // mentioned signing, and an agent does not name the same fact the same way
  // twice, so a signed form was sometimes reported as unsigned.
  const form = submission.documents.find((d) => /application/i.test(d.doc));
  if (form) {
    let signature = null;
    for (const piece of form.pieces) {
      const m = piece.text.match(/\bsigned\b[:\s]*([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+)+)/i);
      if (m) {
        signature = { name: m[1], source: piece.label };
        break;
      }
    }
    if (!signature) {
      problems.push({
        rule: "2.2",
        kind: "missing",
        title: "Signature on the application form",
        what: "The application form is not signed.",
        detail: "The guide asks for a signed application form.",
        sources: [form.pieces.at(-1).label],
        foundBy: "rule",
      });
    }
  }

  // 2.3 Address, year built and insured value for every location.
  if (sheet) {
    const gaps = [];
    for (let row = 2; row <= sheet.rowCount; row++) {
      const address = sheet.cells[`B${row}`];
      if (!address || isTotalRow(sheet, row)) continue;
      const missing = [];
      if (!sheet.cells[`D${row}`]) missing.push("the year built");
      if (!sheet.cells[`G${row}`]) missing.push("the insured value");
      if (missing.length) gaps.push({ row, address, missing });
    }
    for (const gap of gaps) {
      problems.push({
        rule: "2.3",
        kind: "missing",
        title: `Details missing for ${gap.address}`,
        what: `The schedule does not give ${gap.missing.join(" or ")} for ${gap.address}.`,
        detail: "The guide asks for the address, year built and insured value of every location.",
        sources: [`${sheet.doc}, row ${gap.row}`],
        foundBy: "rule",
      });
    }
  }

  // 2.4 The same number of locations in every document.
  // One problem, however many documents disagree. An underwriter needs to know
  // that the count is in dispute and where, not to read the same problem twice.
  const counted = facts.find((f) => f.id === "locations_listed");
  const stated = facts.filter(
    (f) =>
      f.id !== "locations_listed" &&
      /location/i.test(f.name) &&
      /^\d+$/.test(String(f.value).trim()) &&
      f.checked
  );
  if (counted) {
    const seen = new Map();
    for (const one of stated) {
      if (Number(one.value) !== Number(counted.value)) seen.set(one.source, one.value);
    }
    if (seen.size) {
      const where = [...seen.entries()].map(([source, v]) => `${source} says ${v}`);
      problems.push({
        rule: "2.4",
        kind: "conflicting",
        title: "Number of locations",
        what: `${where.join(", and ")}. The schedule lists ${counted.value}.`,
        detail: "The guide asks for the same number of locations in every document.",
        sources: [...seen.keys(), counted.source],
        foundBy: "rule",
      });
    }
  }

  // Each problem gets an id of its own. A rule number is not one: rule 2.3
  // fires once per location with details missing, so a file can hold three
  // problems that all say "2.3". Screens key on the id, and a key that is not
  // unique makes two problems behave as one - tick one and both tick.
  return problems.map((problem, i) => ({ id: `${problem.rule}-${i + 1}`, ...problem }));
}
