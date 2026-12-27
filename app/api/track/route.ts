// Receives funnel events from the browser (lib/track.ts) and stores them in
// the bloomia_funnel_events table. Reporting reads that table: see supabase/schema.sql.
//
// Always answers 204, even when the event could not be stored, so tracking can
// never get in a visitor's way.
//
// Two things keep the table from filling with rows that are not visitors: requests
// from crawlers and scripts are dropped, and one browser can store SESSION_CAP events
// at most. Rows older than 90 days are removed by /api/cleanup-events.

import { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const EVENTS = new Set([
  "quiz_opened",
  "step_completed",
  "quiz_completed",
  "order_viewed",
  "checkout_started",
  "success_viewed",
  "result_viewed",
  "upsell_viewed",
  "upsell_accepted",
  "upsell_declined",
]);

/** A whole funnel is about 20 events; nothing honest comes near this. */
const SESSION_CAP = 100;

// Crawlers, link previewers, headless browsers and plain scripts, by what they call
// themselves. (?<!cu)bot: "Cubot" is a phone brand, not a bot. In-app browsers
// (Instagram, Facebook) are real visitors and are not listed.
const NOT_A_VISITOR =
  /(?<!cu)bot\b|crawl|spider|slurp|headless|lighthouse|pagespeed|facebookexternalhit|meta-external|prerender|puppeteer|playwright|phantomjs|selenium|curl\/|wget\/|python|axios\/|node-fetch|undici|go-http-client|okhttp|java\//i;

const short = (value: unknown, max = 200): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

function cleanAnswer(value: unknown): string | string[] | null {
  if (typeof value === "string") return short(value, 80);
  if (Array.isArray(value)) {
    const list = value.map((v) => short(v, 80)).filter((v): v is string => v !== null);
    return list.length ? list.slice(0, 30) : null;
  }
  return null;
}

function cleanMeta(value: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!value || typeof value !== "object") return out;
  for (const [key, v] of Object.entries(value as Record<string, unknown>).slice(0, 20)) {
    if (!/^[a-z_]{1,40}$/.test(key)) continue;
    if (typeof v === "string") {
      const s = short(v);
      if (s) out[key] = s;
    } else if (typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) {
      out[key] = v;
    }
  }
  return out;
}

const done = () => new Response(null, { status: 204 });

export async function POST(req: NextRequest) {
  try {
    const agent = req.headers.get("user-agent") ?? "";
    if (!agent || NOT_A_VISITOR.test(agent)) return done();

    const body = await req.json();
    if (!body || typeof body !== "object") return done();
    if (!UUID.test(body.session_id ?? "") || !EVENTS.has(body.event)) return done();

    // One lookup on the session index. If it fails the event is still stored:
    // losing real visitors would cost more than a few extra rows.
    const { count } = await supabase
      .from("bloomia_funnel_events")
      .select("id", { count: "exact", head: true })
      .eq("session_id", body.session_id);
    if ((count ?? 0) >= SESSION_CAP) return done();

    const step = Number.isInteger(body.step) && body.step >= 0 && body.step <= 100 ? body.step : null;

    const { error } = await supabase.from("bloomia_funnel_events").insert({
      session_id: body.session_id,
      order_id: UUID.test(body.order_id ?? "") ? body.order_id : null,
      event: body.event,
      step,
      step_key: short(body.step_key, 40),
      answer: cleanAnswer(body.answer),
      meta: cleanMeta(body.meta),
    });
    if (error) console.error("track: insert error", error.message);
  } catch (err) {
    console.error("track: bad request", err);
  }
  return done();
}
