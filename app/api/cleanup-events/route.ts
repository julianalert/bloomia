// Removes funnel events older than KEEP_DAYS, once a day (vercel.json), so the
// bloomia_funnel_events table stops growing with traffic it no longer reports on:
// the three funnel reports in supabase/schema.sql read the last 30 days only.
// Orders are never touched here.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEEP_DAYS = 90;
const DAY_MS = 86_400_000;

// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const before = new Date(Date.now() - KEEP_DAYS * DAY_MS).toISOString();
  const { count, error } = await supabase
    .from("bloomia_funnel_events")
    .delete({ count: "exact" })
    .lt("created_at", before);

  if (error) {
    console.error("cleanup-events:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  console.log(`cleanup-events: removed ${count ?? 0} events from before ${before}`);
  return NextResponse.json({ removed: count ?? 0, before });
}
