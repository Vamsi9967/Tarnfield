// Connecting a Gmail account, read only.
//
// Why this and not forwarding: a visitor should not have to change anything in
// their own mail settings to try the product. They press one button, Google
// asks them whether Tarnfield may READ their mail, and that is the whole
// setup. Nothing is added to their account and nothing is sent from it.
//
// What we ask for, and nothing more:
//   gmail.readonly  - read messages and attachments
//   openid, email   - so the screen can say which mailbox is connected
// There is no scope here that can send, label, delete or change a setting.
// Google shows the person that list on the consent screen, so the promise on
// our page is one they can check for themselves.
//
// Where the token lives: in one cookie on their own browser, encrypted with a
// key only the server has, marked httpOnly so page code cannot read it. No
// mailbox token is written to the database. Signing out deletes the cookie,
// and the person can also remove Tarnfield at myaccount.google.com/permissions.
import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "tf_gmail";
const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "openid",
  "email",
].join(" ");

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function redirectUri(origin) {
  // Must match a redirect URI listed on the Google client, character for
  // character. Set GOOGLE_REDIRECT_URI when the deployed origin differs from
  // the one the browser used, for example behind a proxy.
  return process.env.GOOGLE_REDIRECT_URI ?? `${origin}/api/google/callback`;
}

export function authUrl(origin, state) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
  url.searchParams.set("redirect_uri", redirectUri(origin));
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", SCOPES);
  // offline + consent: Google only hands back a refresh token when asked, and
  // only on a consent screen the person actually sees. Without it the
  // connection would die an hour later and look broken.
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("include_granted_scopes", "true");
  if (state) url.searchParams.set("state", state);
  return url.toString();
}

export async function exchangeCode(code, origin) {
  const body = new URLSearchParams({
    code,
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    redirect_uri: redirectUri(origin),
    grant_type: "authorization_code",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json();
  if (!response.ok) return { ok: false, why: data.error_description ?? data.error ?? "Google refused the code." };
  return { ok: true, tokens: data };
}

async function refresh(refreshToken) {
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json();
  if (!response.ok) return { ok: false, why: data.error_description ?? data.error ?? "Google refused the refresh." };
  return { ok: true, tokens: data };
}

// --- the cookie -----------------------------------------------------------

function key() {
  // Derived from the client secret, so there is one less thing to set up. The
  // secret never leaves the server, and this derived key never leaves it
  // either: only the sealed result goes to the browser.
  return crypto.scryptSync(process.env.GOOGLE_CLIENT_SECRET ?? "", "tarnfield-gmail", 32);
}

function seal(value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}

function open(sealed) {
  try {
    const [iv, tag, body] = String(sealed).split(".").map((p) => Buffer.from(p, "base64url"));
    const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    return JSON.parse(plain);
  } catch {
    // A cookie we cannot open is a cookie we ignore. It means the server's
    // secret changed, or someone edited it. Either way: not connected.
    return null;
  }
}

export async function saveConnection({ tokens, email }) {
  const jar = await cookies();
  jar.set(COOKIE, seal({
    refresh: tokens.refresh_token ?? null,
    access: tokens.access_token ?? null,
    expires: Date.now() + (Number(tokens.expires_in ?? 3600) - 60) * 1000,
    email: email ?? null,
  }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearConnection() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

// The access token to call Gmail with, refreshed if it has run out. Returns
// null when nobody has connected a mailbox in this browser.
export async function connection() {
  const jar = await cookies();
  const held = open(jar.get(COOKIE)?.value);
  if (!held) return null;

  if (held.access && held.expires > Date.now()) return held;
  if (!held.refresh) return null;

  const fresh = await refresh(held.refresh);
  if (!fresh.ok) return { ...held, access: null, why: fresh.why };

  const updated = {
    ...held,
    access: fresh.tokens.access_token,
    expires: Date.now() + (Number(fresh.tokens.expires_in ?? 3600) - 60) * 1000,
  };
  // Write the new access token back, so the next page load does not refresh
  // again. In a server component this quietly does nothing, which is fine.
  try {
    jar.set(COOKIE, seal(updated), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  } catch {}
  return updated;
}
