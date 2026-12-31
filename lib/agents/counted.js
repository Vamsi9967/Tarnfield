import { isTotalRow } from "../read/xlsx.js";
// Facts worked out in code, not read by an agent.
// Counts, sums, ages and comparisons are arithmetic. A model can get them
// wrong and a source check cannot catch that, because no document says "14" —
// the spreadsheet simply has fourteen rows. So we count them ourselves.
//
// Each counted fact carries a "basis": how it was worked out, in plain words,
// so a person can check the reasoning as well as the source.

const findColumn = (headers, word) =>
  Object.keys(headers).find((col) => headers[col].toLowerCase().includes(word)) ?? null;

export function countedFacts(submission, thisYear) {
  const sheet = submission.documents.find((d) => d.type === "xlsx");
  if (!sheet) return [];

  const { cells, headers, rowCount } = sheet;
  const addressCol = findColumn(headers, "address");
  const builtCol = findColumn(headers, "year");
  const valueCol = findColumn(headers, "value");
  const sprinklerCol = findColumn(headers, "sprinkler");
  if (!addressCol) return [];

  // A location row is any row with an address that is not the total row.
  const rows = [];
  for (let row = 2; row <= rowCount; row++) {
    const address = cells[`${addressCol}${row}`];
    if (!address || isTotalRow(sheet, row)) continue;
    rows.push({
      row,
      address,
      built: builtCol ? Number(cells[`${builtCol}${row}`]) : NaN,
      value: valueCol ? Number(cells[`${valueCol}${row}`]) : NaN,
      sprinkler: sprinklerCol ? cells[`${sprinklerCol}${row}`] : null,
    });
  }
  if (!rows.length) return [];

  const first = rows[0].row;
  const last = rows[rows.length - 1].row;
  const facts = [];
  const add = (id, name, value, source, basis) =>
    facts.push({ id, name, value, source, basis, computed: true, checked: true });

  add(
    "locations_listed",
    "Locations listed in the schedule",
    String(rows.length),
    `${sheet.doc}, column ${addressCol}`,
    `Counted every row with an address: rows ${first} to ${last}.`
  );

  const withYear = rows.filter((r) => Number.isFinite(r.built));
  if (withYear.length === rows.length && withYear.length) {
    const oldest = withYear.reduce((a, b) => (a.built <= b.built ? a : b));
    const newest = withYear.reduce((a, b) => (a.built >= b.built ? a : b));
    add("oldest_building", "Oldest building",
      `${oldest.address}. Built ${oldest.built}, so it is ${thisYear - oldest.built} years old.`,
      `${sheet.doc}, row ${oldest.row}`,
      `Compared the year built in every row. ${thisYear} minus ${oldest.built} is ${thisYear - oldest.built}.`);
    add("newest_building", "Newest building",
      `${newest.address}. Built ${newest.built}.`,
      `${sheet.doc}, row ${newest.row}`,
      `Compared the year built in every row.`);
  } else if (withYear.length !== rows.length) {
    add("oldest_building", "Oldest building", "Not found",
      `${sheet.doc}, column ${builtCol}`,
      `${rows.length - withYear.length} of ${rows.length} rows have no year built, so the oldest cannot be worked out.`);
  }

  const withValue = rows.filter((r) => Number.isFinite(r.value));
  if (withValue.length === rows.length && withValue.length) {
    const sum = withValue.reduce((t, r) => t + r.value, 0);
    add("value_added_up", "Insured values added up",
      `$${sum.toLocaleString("en-US")}`,
      `${sheet.doc}, column ${valueCol}`,
      `Added the insured value in rows ${first} to ${last}.`);

    // The sheet's own total, if it has one below the last location.
    const totalRow = Number(last) + 1;
    const stated = Number(cells[`${valueCol}${totalRow}`]);
    if (Number.isFinite(stated)) {
      add("value_stated", "Total insured value, as the schedule states it",
        `$${stated.toLocaleString("en-US")}`,
        `${sheet.doc}, row ${totalRow}`,
        `Read from the total row.`);
    }

    const largest = withValue.reduce((a, b) => (a.value >= b.value ? a : b));
    add("largest_building_value", "Largest insured value of one building",
      `$${largest.value.toLocaleString("en-US")}, ${largest.address}`,
      `${sheet.doc}, row ${largest.row}`,
      `Compared the insured value in every row.`);
  }

  if (sprinklerCol) {
    const yes = rows.filter((r) => /^y/i.test(String(r.sprinkler ?? "")));
    add("sprinklers", "Buildings with sprinklers",
      yes.length === rows.length ? `All ${rows.length}` : `${yes.length} of ${rows.length}`,
      `${sheet.doc}, column ${sprinklerCol}`,
      `Counted the rows marked yes in column ${sprinklerCol}.`);
  }

  return facts;
}

// The five full years a submission must cover, and which of them the claims
// document actually shows. Read from the document's own table, in code.
//
// This used to read the agent's facts. It does not any more: an agent names
// the same fact differently from one run to the next, and a requirement check
// must give the same answer every time.
export function claimYears(submission, thisYear) {
  const required = [];
  for (let y = thisYear - 5; y <= thisYear - 1; y++) required.push(y);

  // Every claims document in the file, not just the first. When a broker sends
  // a corrected history, the file holds both, and a year shown in either one
  // has been shown.
  const docs = (submission.documents ?? []).filter((d) => /claim/i.test(d.doc));
  const rows = [];
  for (const doc of docs) {
    // An older stored submission can hold a document's name without its text.
    for (const piece of doc.pieces ?? []) {
      for (const line of piece.text.split("\n")) {
        // A year, then a number of claims, somewhere on the same line.
        const m = line.match(/^\s*((?:19|20)\d{2})\s+(\d+)\b(.*)$/);
        if (!m) continue;
        const year = Number(m[1]);
        if (!required.includes(year)) continue;
        let paid = 0;
        for (const money of m[3].matchAll(/\$([\d,]+)/g)) paid += Number(money[1].replace(/,/g, ""));
        rows.push({ year, count: Number(m[2]), paid, source: piece.label });
      }
    }
  }

  // One row per year. Documents are read in the order the file holds them, so
  // a corrected history sent later replaces the year it corrects. Without this
  // a year would be counted twice and the claim totals would be wrong.
  const byYear = new Map();
  for (const row of rows) byYear.set(row.year, row);
  const kept = [...byYear.values()].sort((a, b) => a.year - b.year);

  return {
    required,
    present: kept.map((r) => r.year),
    missing: required.filter((y) => !byYear.has(y)),
    count: kept.reduce((t, r) => t + r.count, 0),
    paid: kept.reduce((t, r) => t + r.paid, 0),
    source: kept[0]?.source ?? docs[0]?.pieces[0]?.label ?? null,
    rows: kept,
  };
}
