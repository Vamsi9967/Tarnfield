// Press "Connect Gmail" and you land here, then on Google's consent screen.
//
// Nothing is decided here. We send the person to Google with the read only
// scopes and a one-time state value, and Google asks them.
import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { authUrl, googleConfigured } from "@/lib/google/oauth";
import { originOf } from "@/lib/google/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  const origin = originOf(request);
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/connect?problem=nogoogle", origin));
  }

  // State ties the answer we get back to the request we made, so a link
  // someone else sends cannot connect a mailbox to this browser.
  const state = crypto.randomBytes(16).toString("base64url");
  const jar = await cookies();
  jar.set("tf_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });

  return NextResponse.redirect(authUrl(origin, state));
}
