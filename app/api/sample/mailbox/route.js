// What the overview asks for when it is showing the sample mailbox.
//
// Same shape as /api/gmail, with sample: true so the screen can say plainly
// that this is a stand-in. Reading is free and nothing is prepared here.
import { NextResponse } from "next/server";
import { sampleMessages, SAMPLE_ADDRESS } from "@/lib/inbox/sampleMailbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({
      configured: true,
      connected: true,
      sample: true,
      email: SAMPLE_ADDRESS,
      messages: await sampleMessages(),
    });
  } catch (error) {
    return NextResponse.json({
      configured: true,
      connected: false,
      sample: true,
      messages: [],
      why: `The sample emails could not be read. ${error.message}`,
    });
  }
}
