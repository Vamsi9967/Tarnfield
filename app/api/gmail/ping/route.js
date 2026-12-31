// "Has anything arrived?"
//
// The overview asks this every few seconds while it is open. It is one Gmail
// call and one number: the mailbox's historyId, which moves whenever the
// mailbox does. Only when that number changes does the screen go and fetch
// the list of messages, so watching a mailbox costs almost nothing.
//
// This is ordinary software, not an agent. It notices. It does not read.
import { NextResponse } from "next/server";
import { connection } from "@/lib/google/oauth";
import { mailboxState } from "@/lib/google/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const held = await connection();
  if (!held?.access) return NextResponse.json({ connected: false });

  try {
    const state = await mailboxState(held.access);
    return NextResponse.json({ connected: true, ...state });
  } catch (error) {
    return NextResponse.json({ connected: false, why: error.message });
  }
}
