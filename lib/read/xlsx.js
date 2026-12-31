// Reads a spreadsheet cell by cell, keeping the real cell names (B14, G16).
// A spreadsheet is a zip of XML files, so we unzip it and read the first sheet.
import { unzipSync, strFromU8 } from "fflate";
import { tidy, unescapeXml } from "./text.js";

const CELL = /<c\s+r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;

// Pull the text out of one cell, whichever way the file stores it.
function cellValue(attrs, body, shared) {
  if (!body) return "";
  const inline = /<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/.exec(body);
  if (inline) return unescapeXml(inline[1]);
  const plainText = /<t[^>]*>([\s\S]*?)<\/t>/.exec(body);
  const value = /<v>([\s\S]*?)<\/v>/.exec(body);
  if (/t="s"/.test(attrs) && value) return shared[Number(value[1])] ?? "";
  if (value) return unescapeXml(value[1]);
  if (plainText) return unescapeXml(plainText[1]);
  return "";
}

export function readXlsx(bytes, docName) {
  const zip = unzipSync(new Uint8Array(bytes));
  const names = Object.keys(zip);

  // Some files keep all their text in one shared list; ours uses inline text.
  const shared = [];
  if (zip["xl/sharedStrings.xml"]) {
    const xml = strFromU8(zip["xl/sharedStrings.xml"]);
    for (const m of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      const parts = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => unescapeXml(t[1]));
      shared.push(parts.join(""));
    }
  }

  const sheetName =
    names.find((n) => /^xl\/worksheets\/sheet1\.xml$/.test(n)) ||
    names.find((n) => /^xl\/worksheets\/.*\.xml$/.test(n));
  if (!sheetName) throw new Error(`No sheet found in ${docName}`);
  const sheet = strFromU8(zip[sheetName]);

  // Every cell, by its real name.
  const cells = {};
  const columns = new Set();
  let lastRow = 0;
  for (const m of sheet.matchAll(CELL)) {
    const [, col, rowText, attrs, body] = m;
    const row = Number(rowText);
    const value = tidy(cellValue(attrs, body, shared));
    if (value === "") continue;
    cells[`${col}${row}`] = value;
    columns.add(col);
    if (row > lastRow) lastRow = row;
  }
  const cols = [...columns].sort((a, b) => (a.length - b.length) || a.localeCompare(b));

  // Row 1 holds the column names, so a fact can say what a column means.
  const headers = {};
  for (const col of cols) headers[col] = cells[`${col}1`] ?? "";

  // One piece per row, named the way a person would say it.
  const pieces = [];
  for (let row = 1; row <= lastRow; row++) {
    const filled = cols.filter((col) => cells[`${col}${row}`] !== undefined);
    if (!filled.length) continue;
    const text = filled
      .map((col) => `${col}${row} ${headers[col] ? `(${headers[col]})` : ""}: ${cells[`${col}${row}`]}`)
      .join(" | ");
    pieces.push({ doc: docName, kind: "row", row, label: `${docName}, row ${row}`, text });
  }

  // One piece per column too, because some facts are about a whole column.
  for (const col of cols) {
    const values = [];
    for (let row = 2; row <= lastRow; row++) {
      const v = cells[`${col}${row}`];
      if (v !== undefined) values.push(`row ${row}: ${v}`);
    }
    if (!values.length) continue;
    pieces.push({
      doc: docName,
      kind: "column",
      column: col,
      label: `${docName}, column ${col}`,
      text: `${headers[col] || col} — ${values.join("; ")}`,
    });
  }

  return { doc: docName, type: "xlsx", cells, headers, columns: cols, rowCount: lastRow, pieces };
}

// A row that sums the ones above it is not a location, however it is labelled.
// Larkmoor's schedule puts "Total" in the first column and Brightwater's puts
// it in the address column, so look across the whole row rather than trusting
// one cell to be empty.
export function isTotalRow(sheet, row) {
  for (let i = 0; i < 26; i++) {
    const value = sheet.cells[`${String.fromCharCode(65 + i)}${row}`];
    if (value && /^\s*(sub[-\s]?)?(total|totals|grand total)\b/i.test(String(value))) return true;
  }
  return false;
}
