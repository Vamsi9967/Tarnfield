// What has actually arrived, read back from the database.
//
// The screens still show the recorded run by default, because the deployed
// link must work whether or not a database is reachable. This route is what a
// real queue reads: submissions that were forwarded in and stored.
import { NextResponse } from "next/server";
import { listArrivals } from "@/lib/db/submissions";
import { dbConfigured } from "@/lib/db/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!dbConfigured()) {
    return NextResponse.json({
      configured: false,
      why: "No SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on this server, so nothing is stored yet.",
      rows: [],
    });
  }

  const { ok, why, rows } = await listArrivals();
  if (!ok) return NextResponse.json({ configured: true, why, rows: [] }, { status: 502 });

  return NextResponse.json({ configured: true, count: rows.length, rows });
}
