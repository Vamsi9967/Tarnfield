// The tag that makes a forwarding address belong to one person.
//
// It is worked out from the address rather than stored, so the same address
// always gives the same tag and two people never share one. It lives in its
// own file because both the API route and the sign-in callback need it.
import { createHmac } from "node:crypto";

export function tagFor(email) {
  const secret = process.env.INBOUND_SECRET ?? "tarnfield-demo";
  return createHmac("sha256", secret).update(email.trim().toLowerCase()).digest("hex").slice(0, 10);
}

export function addressFor(email) {
  const domain = process.env.INBOUND_DOMAIN;
  const tag = tagFor(email);
  return { tag, address: domain ? `submissions+${tag}@${domain}` : null, live: Boolean(domain) };
}
