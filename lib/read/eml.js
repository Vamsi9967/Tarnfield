// Reads an email file (.eml) into its headers, its text, and its attachments.
// A downloaded Gmail message is an .eml, so the same code reads real mail.
import { tidy } from "./text.js";

function splitHeaders(block) {
  const headers = {};
  // A header can run onto the next line if that line starts with a space.
  const unfolded = block.replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const m = /^([A-Za-z0-9-]+):\s*([\s\S]*)$/.exec(line);
    if (m) headers[m[1].toLowerCase()] = m[2].trim();
  }
  return headers;
}

function decodeQuotedPrintable(s) {
  return s
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function decodeBody(headers, body) {
  const encoding = (headers["content-transfer-encoding"] || "").toLowerCase();
  if (encoding === "base64") return Buffer.from(body.replace(/\s/g, ""), "base64");
  if (encoding === "quoted-printable") return Buffer.from(decodeQuotedPrintable(body), "binary");
  return Buffer.from(body, "utf8");
}

function filenameOf(headers) {
  const source = `${headers["content-disposition"] || ""}; ${headers["content-type"] || ""}`;
  const m = /(?:filename|name)\s*=\s*"?([^";]+)"?/i.exec(source);
  return m ? m[1].trim() : null;
}

export function readEml(bytes) {
  const raw = Buffer.from(bytes).toString("binary");
  const split = raw.indexOf("\n\n") >= 0 ? raw.indexOf("\n\n") : raw.indexOf("\r\n\r\n");
  const headers = splitHeaders(raw.slice(0, split));
  const rest = raw.slice(split).replace(/^\r?\n\r?\n/, "");

  const boundary = /boundary\s*=\s*"?([^";]+)"?/i.exec(headers["content-type"] || "")?.[1];
  const email = {
    from: headers.from || "",
    to: headers.to || "",
    subject: headers.subject || "",
    date: headers.date || "",
    body: "",
  };
  const attachments = [];

  if (!boundary) {
    email.body = tidy(decodeBody(headers, rest).toString("utf8"));
    return { email, attachments };
  }

  // Walk each part between the boundary markers.
  for (const part of rest.split(`--${boundary}`)) {
    const trimmed = part.replace(/^\r?\n/, "");
    if (!trimmed || trimmed.startsWith("--")) continue;
    // The blank line between a part's headers and its body. A message can mix
    // CRLF headers with LF body text, so take whichever separator comes first,
    // not whichever we look for first.
    const crlf = trimmed.indexOf("\r\n\r\n");
    const lf = trimmed.indexOf("\n\n");
    const cut = crlf >= 0 && (lf < 0 || crlf <= lf) ? crlf : lf;
    if (cut < 0) continue;
    const partHeaders = splitHeaders(trimmed.slice(0, cut));
    const partBody = trimmed.slice(cut).replace(/^\r?\n\r?\n/, "");
    const type = (partHeaders["content-type"] || "").toLowerCase();
    const filename = filenameOf(partHeaders);

    if (!filename && type.startsWith("text/plain")) {
      email.body = tidy(decodeBody(partHeaders, partBody).toString("utf8"));
    } else if (filename) {
      attachments.push({
        filename,
        contentType: type.split(";")[0].trim(),
        bytes: decodeBody(partHeaders, partBody),
      });
    }
  }
  return { email, attachments };
}
