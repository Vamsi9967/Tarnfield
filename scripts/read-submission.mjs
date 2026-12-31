// Shows exactly what the reading layer gives the agents. No AI involved.
import { readFile } from "node:fs/promises";
import { readSubmission, readGuide, checkSource } from "../lib/read/submission.js";

const sub = await readSubmission(await readFile("sample-files/larkmoor/covering-note.eml"));
const guide = await readGuide(await readFile("sample-files/appetite-guide.pdf"));
const all = [...sub.pieces, ...guide.pieces];

console.log(`Email from ${sub.email.from}`);
console.log(`Subject: ${sub.email.subject}`);
console.log(`${sub.attachmentCount} attachments, ${sub.unreadable.length} unreadable\n`);
console.log("Documents the agents can read:");
for (const d of sub.documents) console.log(`  ${d.doc.padEnd(20)} ${d.type.padEnd(6)} ${d.pieces.length} pieces`);
console.log(`  ${guide.doc.padEnd(20)} ${guide.type.padEnd(6)} ${guide.pieces.length} pieces  (Tarnfield's own)`);

console.log(`\nAll ${all.length} source labels an agent may cite:`);
for (const p of all) console.log(`  ${p.label}`);

// Every source already written by hand in data/files.js must resolve.
const claimed = [
  ["Spreadsheet, row 16", "84,600,000"],
  ["Spreadsheet, row 14", "412 Marlow Street"],
  ["Spreadsheet, row 14", "1966"],
  ["Spreadsheet, column H", "Yes"],
  ["Spreadsheet, column C", "Ohio"],
  ["Spreadsheet, row 2", "2021"],
  ["Spreadsheet, row 5", "8,900,000"],
  ["Application form, page 2", "Larkmoor Hotel Group"],
  ["Application form, page 2", "12"],
  ["Application form, page 2", "640"],
  ["Application form, page 4", "11"],
  ["Application form, page 6", "Grace Larkin"],
  ["Claims history, page 1", "$212,000"],
  ["Claims history, page 2", "Kitchen fire"],
  ["Covering note", "Hollis Reed"],
  ["Appetite guide, page 2", "60"],
  ["Spreadsheet, row 14", "wiring replaced in 2009"], // must FAIL: invented
  ["Spreadsheet, row 99", "anything"],                 // must FAIL: no such row
];
console.log("\nSource checks:");
let bad = 0;
for (const [label, value] of claimed) {
  const r = checkSource(all, label, value);
  const expectedToFail = /wiring|row 99/.test(label + value);
  const correct = r.ok !== expectedToFail;
  if (!correct) bad++;
  console.log(`  ${correct ? "ok " : "WRONG"}  ${r.ok ? "found   " : "not found"}  ${label}  ->  "${value}"${r.why ? `  (${r.why})` : ""}`);
}
console.log(bad ? `\n${bad} checks behaved wrongly` : "\nEvery source check behaved as expected.");
