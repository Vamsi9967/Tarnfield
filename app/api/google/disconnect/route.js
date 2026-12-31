// Disconnecting. Deletes the cookie, which is the only place the token was.
//
// The page also points at myaccount.google.com/permissions, because removing
// Tarnfield there is the person's own switch and does not depend on us.
import { NextResponse } from "next/server";
import { clearConnection } from "@/lib/google/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  await clearConnection();
  return NextResponse.json({ ok: true });
}
