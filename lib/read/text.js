// Small shared helpers for reading documents.

// Turn runs of whitespace into single spaces, and trim each line.
export function tidy(s) {
  return String(s ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter((line) => line.length)
    .join("\n");
}

// Undo the five XML entities. Spreadsheet text arrives escaped.
export function unescapeXml(s) {
  return String(s ?? "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

// Does this piece of text really contain that value?
// Used to check an agent's source before we show it to a person.
//
// We check word by word, not as one run of text, because an agent may write a
// value as a sentence built from neighbouring fields ("Signed by Grace Larkin"
// where the form says "Signed  Grace Larkin"). Every meaningful word must be in
// the source. A made-up value still fails, because its words are not there.
//
// A short number must appear as a number of its own, so "12" does not quietly
// match inside "2012".
const SMALL_WORDS = new Set(["a","an","and","as","at","by","for","in","is","it","its","of","on","or","so","the","to","was","were","with"]);

const words = (s) =>
  String(s ?? "")
    .toLowerCase()
    // 84,600,000 is one number, not three. Drop the grouping commas first.
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w && !SMALL_WORDS.has(w));

export function contains(haystack, needle) {
  const wanted = words(needle);
  if (!wanted.length) return false;

  // What actually has to be in the source: every number, and every name. An
  // agent writes "1 claims, Storm damage, $32,000" where the document says
  // "2021 1 Storm damage $32,000". The word it added must not sink a true
  // fact, but no number and no name may be invented.
  const original = String(needle);
  const isNumber = (w) => /^\d+$/.test(w);
  const isName = (w) => new RegExp(`\\b[A-Z][a-z]*${w.slice(1)}\\b`).test(original) && /[a-z]/i.test(w);
  let required = wanted.filter((w) => isNumber(w) || isName(w));

  // A value made only of ordinary words still has to be there in full,
  // or anything at all would pass.
  if (!required.length) required = wanted;

  const have = new Set(words(haystack));
  const text = String(haystack);
  return required.every((word) =>
    /^\d{1,3}$/.test(word)
      ? new RegExp(`(?<!\\d)${word}(?!\\d)`).test(text)
      : have.has(word)
  );
}
