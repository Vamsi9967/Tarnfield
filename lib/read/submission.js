// Reads one broker email and everything attached to it, in plain code.
// The result is a list of labelled pieces: "Application form, page 2",
// "Spreadsheet, row 14". An agent must name one of these labels for every
// fact it finds, and checkSource then proves the value is really in there.
import { readEml } from "./eml.js";
import { readPdf } from "./pdf.js";
import { readXlsx } from "./xlsx.js";
import { contains } from "./text.js";

// What a person would call each file. Keeps sources short and readable.
const NAMES = {
  "application-form": "Application form",
  "locations-and-values": "Spreadsheet",
  "claims-history-revised": "Claims history (revised)",
  "claims-history": "Claims history",
  "appetite-guide": "Appetite guide",
  "covering-note": "Covering note",
};

export function documentName(filename) {
  const stem = String(filename).replace(/\.[^.]+$/, "").toLowerCase();
  if (NAMES[stem]) return NAMES[stem];
  const words = stem.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Read a list of files the same way attachments are read. Shared by the
// mailbox and by files a person drops into Tarnfield, so a dropped PDF gets
// exactly the same page-by-page treatment as an emailed one.
async function readFiles(files) {
  const documents = [];
  const unreadable = [];

  for (const file of files) {
    const name = documentName(file.filename);
    try {
      if (/\.pdf$/i.test(file.filename)) {
        documents.push({ ...(await readPdf(file.bytes, name)), filename: file.filename });
      } else if (/\.xlsx$/i.test(file.filename)) {
        documents.push({ ...readXlsx(file.bytes, name), filename: file.filename });
      } else {
        unreadable.push({ filename: file.filename, why: "Not a PDF or spreadsheet" });
      }
    } catch (error) {
      // We never guess at a document we couldn't open. We say so instead.
      unreadable.push({ filename: file.filename, why: error.message });
    }
  }

  return { documents, unreadable };
}

// Documents a person dropped into Tarnfield, with no email around them.
//
// There is no covering note to read, so one is written here. It records what
// actually happened and nothing more: a person opened "Add a submission" and
// put these files in. That is a fact about how the file started, the same way
// an email's From line is a fact, and it is all this note says.
//
// It deliberately does not say whether anything is missing, complete or
// acceptable. Every one of those answers still has to come out of the
// documents, which is the Checker's job and not this note's.
export async function readDropped(files, { at = new Date() } = {}) {
  const when = at.toISOString().slice(0, 10);
  const names = files.map((f) => f.filename).join(", ");
  const text =
    `A person added these documents to Tarnfield by hand on ${when}, as a new ` +
    `submission to be prepared. They did not arrive by email, so there is no ` +
    `broker's covering note. The files are: ${names}.`;

  const note = {
    doc: "How this arrived",
    type: "email",
    pieces: [{ doc: "How this arrived", kind: "email", label: "How this arrived", text }],
  };

  const { documents, unreadable } = await readFiles(files);
  const all = [note, ...documents];

  return {
    email: { from: "", to: "", subject: "", date: at.toISOString(), body: text },
    documents: all,
    pieces: all.flatMap((d) => d.pieces),
    unreadable,
    attachmentCount: files.length,
  };
}

export async function readSubmission(emlBytes) {
  const { email, attachments } = readEml(emlBytes);

  // The email itself is a document too. The Reader uses it to work out
  // what this message is, and some facts only appear here.
  const coveringNote = {
    doc: "Covering note",
    type: "email",
    pieces: [
      {
        doc: "Covering note",
        kind: "email",
        label: "Covering note",
        text: `From: ${email.from}\nTo: ${email.to}\nDate: ${email.date}\nSubject: ${email.subject}\n\n${email.body}`,
      },
    ],
  };

  const documents = [coveringNote];
  const unreadable = [];

  for (const file of attachments) {
    const name = documentName(file.filename);
    try {
      if (/\.pdf$/i.test(file.filename)) {
        documents.push({ ...(await readPdf(file.bytes, name)), filename: file.filename });
      } else if (/\.xlsx$/i.test(file.filename)) {
        documents.push({ ...readXlsx(file.bytes, name), filename: file.filename });
      } else {
        unreadable.push({ filename: file.filename, why: "Not a PDF or spreadsheet" });
      }
    } catch (error) {
      // We never guess at a document we couldn't open. We say so instead.
      unreadable.push({ filename: file.filename, why: error.message });
    }
  }

  const pieces = documents.flatMap((d) => d.pieces);
  return { email, documents, pieces, unreadable, attachmentCount: attachments.length };
}

// Read Tarnfield's own appetite guide. The broker never sends this one.
export async function readGuide(pdfBytes) {
  return readPdf(pdfBytes, "Appetite guide");
}

export function findPiece(pieces, label) {
  const want = String(label ?? "").trim().toLowerCase();
  return pieces.find((p) => p.label.toLowerCase() === want) ?? null;
}

// Does the source an agent named exist, and does it really hold that value?
// If not, the fact is shown as "not found" rather than taken on trust.
export function checkSource(pieces, label, value) {
  const piece = findPiece(pieces, label);
  if (!piece) return { ok: false, piece: null, why: "No such source" };
  if (!contains(piece.text, value)) return { ok: false, piece, why: "The source doesn't contain that value" };
  return { ok: true, piece, why: null };
}
