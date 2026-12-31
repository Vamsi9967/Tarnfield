// Reads a PDF into one piece of text per page.
// Page by page, so every fact an agent finds can name the page it came from.
import { extractText, getDocumentProxy } from "unpdf";
import { tidy } from "./text.js";

export async function readPdf(bytes, docName) {
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const { text } = await extractText(pdf, { mergePages: false });
  const pieces = text.map((pageText, i) => ({
    doc: docName,
    kind: "page",
    page: i + 1,
    label: `${docName}, page ${i + 1}`,
    text: tidy(pageText),
  }));
  return { doc: docName, type: "pdf", pageCount: pdf.numPages, pieces };
}
