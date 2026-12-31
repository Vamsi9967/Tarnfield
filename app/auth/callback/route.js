// Where the emailed link lands.
//
// The link carries a one-time code. Exchanging it here sets the session cookie
// and proves the person can read mail at that address, which is the whole
// point: the forwarding address we hand out is now tied to an address they
// own, not one they typed.
import { NextResponse } from "next/server";
import { sessionClient } from "@/lib/db/session";
import { saveInbox } from "@/lib/db/inboxes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const failed = url.searchParams.get("error_description");

  if (failed) return NextResponse.redirect(new URL(`/connect?problem=${encodeURIComponent(failed)}`, url.origin));
  if (!code) return NextResponse.redirect(new URL("/connect?problem=nocode", url.origin));

  const client = await sessionClient();
  if (!client) return NextResponse.redirect(new URL("/connect?problem=noauth", url.origin));

  const { data, error } = await client.auth.exchangeCodeForSession(code);
  if (error) {
    // Links expire and can only be used once. The wording lives in
    // lib/signInProblem.js with every other sign-in message.
    return NextResponse.redirect(new URL("/connect?problem=expired", url.origin));
  }

  // Remember the connection, so the address survives signing out and back in.
  if (data?.user?.email) await saveInbox(data.user.id, data.user.email);

  return NextResponse.redirect(new URL("/connect", url.origin));
}
