// A mailbox that stands in for a connected one.
//
// Not everyone who opens Tarnfield can sign a Google account in, and nobody
// reviewing it should have to hand us their mail to see what it does. So the
// overview can read three emails that live in this repository instead.
//
// What is simulated: the mailbox. These three messages are files on disk, not
// mail that arrived. Nothing is watched, because nothing can arrive.
//
// What is NOT simulated: everything after that. The same code reads these
// bytes, and the same agents read those documents, as for a real inbox - a
// Gmail message in raw form is an .eml, which is exactly what these are. The
// problems the Checker reports are ones it found in the PDFs and the
// spreadsheet, not answers written down here.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readEml } from "../read/eml.js";

const FILES = [
  { id: "larkmoor", file: "larkmoor/covering-note.eml" },
  { id: "larkmoor-reply", file: "larkmoor/brokers-reply.eml" },
  { id: "brightwater", file: "brightwater/covering-note.eml" },
];

export const SAMPLE_ADDRESS = "submissions@tarnfield.example";

const where = (file) => path.join(process.cwd(), "sample-files", file);

// The raw bytes of one sample email, or null if that is not one of ours.
export async function sampleRaw(id) {
  const found = FILES.find((f) => f.id === id);
  if (!found) return null;
  return readFile(where(found.file));
}

// The list the overview shows. Every line is read out of the .eml itself, so
// the senders, subjects and dates here cannot drift from the files.
export async function sampleMessages() {
  const messages = await Promise.all(
    FILES.map(async ({ id, file }) => {
      const { email, attachments } = readEml(await readFile(where(file)));
      const date = new Date(email.date);
      return {
        id,
        from: email.from || "unknown",
        subject: email.subject || "(no subject)",
        date: Number.isNaN(date.getTime()) ? email.date : date.toISOString(),
        snippet: (email.body || "").replace(/\s+/g, " ").trim().slice(0, 140),
        attachments: attachments.length,
      };
    }),
  );
  return messages.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
