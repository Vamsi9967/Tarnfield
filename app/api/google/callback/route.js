// Where Google sends the person back.
//
// The code in the address is worth one access token and one refresh token. We
// swap it, ask Gmail which mailbox this is, seal both in a cookie and send the
// person back to the page. If they said no, we say so in plain words.
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { exchangeCode, saveConnection } from "@/lib/google/oauth";
import { mailboxAddress } from "@/lib/google/gmail";
import { originOf } from "@/lib/google/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const back = (origin, problem) =>
  NextResponse.redirect(new URL(problem ? `/connect?problem=${problem}` : "/dashboard", origin));

export async function GET(request) {
  const origin = originOf(request);
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const refused = url.searchParams.get("error");

  if (refused) return back(origin, "refused");
  if (!code) return back(origin, "nocode");

  const jar = await cookies();
  const expected = jar.get("tf_state")?.value;
  if (!expected || url.searchParams.get("state") !== expected) return back(origin, "state");
  jar.delete("tf_state");

  const swapped = await exchangeCode(code, origin);
  if (!swapped.ok) return back(origin, "exchange");

  let email = null;
  try {
    email = await mailboxAddress(swapped.tokens.access_token);
  } catch {
    // Not fatal. The connection still works; the page just shows no address.
  }

  await saveConnection({ tokens: swapped.tokens, email });
  return back(origin, null);
}
