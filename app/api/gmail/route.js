// What the Connect screen asks on load: is a mailbox connected, and what has
// arrived in it lately with files attached.
//
// No email is prepared here. Listing is cheap and read only; the agents only
// run when the person presses a button on one message.
import { NextResponse } from "next/server";
import { connection, googleConfigured } from "@/lib/google/oauth";
import { recentWithAttachments } from "@/lib/google/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!googleConfigured()) {
    return NextResponse.json({
      configured: false,
      connected: false,
      why: "This deployment has no Google client, so there is no way to connect a mailbox.",
    });
  }

  const held = await connection();
  if (!held) return NextResponse.json({ configured: true, connected: false });

  if (!held.access) {
    return NextResponse.json({
      configured: true,
      connected: false,
      why: held.why ?? "The connection has expired. Connect again.",
    });
  }

  try {
    const messages = await recentWithAttachments(held.access);
    return NextResponse.json({
      configured: true,
      connected: true,
      email: held.email,
      messages,
    });
  } catch (error) {
    return NextResponse.json({
      configured: true,
      connected: error.status === 401 || error.status === 403 ? false : true,
      email: held.email,
      messages: [],
      why: error.message,
    });
  }
}
