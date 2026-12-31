// The forwarding address for the person who is signed in.
//
// Why forwarding, and not "type your email and we'll read it": knowing an
// address gives software no way to open that mailbox. Reading someone's mail
// needs their permission, through Google's consent screen, plus a token the
// product then holds. Forwarding needs neither. The person stays in control
// and can stop it at any time from their own inbox.
//
// Why there is no email in the request any more: the address comes from the
// session, so it is one the person proved they can read. Taking a typed
// address on trust meant anyone could ask for a stranger's tag.
import { NextResponse } from "next/server";
import { addressFor } from "@/lib/inbox/tag";
import { currentUser } from "@/lib/db/session";
import { getInbox } from "@/lib/db/inboxes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STEPS = [
  "Open Gmail on the web and go to Settings, then See all settings.",
  "Choose Forwarding and POP/IMAP, then Add a forwarding address.",
  "Paste the address above and confirm it.",
  "Google sends that address a code. Tarnfield confirms it for you.",
  "Back in Settings, choose Filters, then Create a new filter. Filter on what your submissions look like, for example has attachment, and forward the matches.",
];

export async function GET() {
  const user = await currentUser();
  if (!user) {
    // 200, not 401. Nobody being signed in is the expected first answer, not a
    // failure, and a 401 here only puts a red error in the browser console for
    // anyone who opens it.
    return NextResponse.json({
      signedIn: false,
      why: "Sign in first, so the address belongs to a mailbox you own.",
    });
  }

  const { tag, address, live } = addressFor(user.email);

  // The stored row is not needed to work out the address, but it tells us when
  // the inbox was connected, which the record should show.
  const stored = await getInbox(user.id);

  return NextResponse.json({
    signedIn: true,
    email: user.email,
    tag,
    address,
    live,
    connectedAt: stored?.connected_at ?? null,
    steps: STEPS,
  });
}
