// The weekly letter, sent by a cron once a day (vercel.json). The letters and the plan are
// in lib/newsletter.ts; this decides who gets which one today.
//
// Everyone who gave her email gets it, whether she bought or not: issue 1 on day
// FIRST_LETTER_DAY after the day she gave it, then one every 7 days, until the issues run out.
//
// Nothing is stored. An issue is due on exactly one calendar day (UTC) for each woman, so
// one run a day sends each letter once. If the cron fires twice, the second send carries
// the same key and the email service drops it. If a day's run is lost, the women due that
// day miss that one issue and get the next one a week later.
//
// One woman, one letter: she is the email address, not the order. Her clock starts at her
// first assessment, so taking it again does not start the letters over. Unsubscribing on any
// of her orders stops them (lib/leadSequence.ts).

import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabase } from "@/lib/supabase";
import type { OrderExtras } from "@/lib/extras";
import { FROM, REPLY_TO, esc } from "@/lib/leadEmails";
import { UNSUBSCRIBED } from "@/lib/leadSequence";
import { ISSUES, letterDay, letterEmail, type Issue } from "@/lib/newsletter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const resend = new Resend(process.env.RESEND_API_KEY);

const DAY_MS = 86_400_000;
/** The email service accepts two requests a second */
const BETWEEN_SENDS_MS = 550;
/** Stop early enough to answer before the function is cut off; the rest is logged */
const STOP_AFTER_MS = 270_000;

interface OrderRow {
  id: string;
  email: string;
  name: string | null;
  created_at: string;
  status: string | null;
  access_token: string | null;
  abandoned_email_sent: number[] | null;
  extras: OrderExtras | null;
}

const FIELDS = "id, email, name, created_at, status, access_token, abandoned_email_sent, extras";

/** Every order of the women who gave their email on the day `issue` is due for, by address. */
async function readersDue(issue: Issue, today: number): Promise<Map<string, OrderRow[]>> {
  const dayStart = today - letterDay(issue) * DAY_MS;
  const { data: joined, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("email")
    .not("email", "is", null)
    .gte("created_at", new Date(dayStart).toISOString())
    .lt("created_at", new Date(dayStart + DAY_MS).toISOString())
    .limit(5000);
  if (error) throw new Error(`issue ${issue.number}: ${error.message}`);

  const typed = Array.from(new Set((joined ?? []).map((row) => row.email as string)));
  const addresses = Array.from(new Set(typed.flatMap((email) => [email, email.toLowerCase()])));
  const byAddress = new Map<string, OrderRow[]>();
  for (let i = 0; i < addresses.length; i += 100) {
    const { data: rows, error: rowsError } = await supabase
      .from("bloomia_protocol_orders")
      .select(FIELDS)
      .in("email", addresses.slice(i, i + 100));
    if (rowsError) throw new Error(`issue ${issue.number}: ${rowsError.message}`);
    for (const row of (rows ?? []) as OrderRow[]) {
      const address = row.email.toLowerCase();
      byAddress.set(address, [...(byAddress.get(address) ?? []), row]);
    }
  }

  // Only the women whose first order is from that day: the others are on an earlier clock
  for (const [address, orders] of byAddress) {
    orders.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    const first = new Date(orders[0].created_at).getTime();
    if (first < dayStart || first >= dayStart + DAY_MS) byAddress.delete(address);
  }
  return byAddress;
}

// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const started = Date.now();
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "";

  let sent = 0;
  let failed = 0;
  let notReached = 0;

  for (const issue of ISSUES) {
    let readers: Map<string, OrderRow[]>;
    try {
      readers = await readersDue(issue, today);
    } catch (err) {
      console.error("newsletter: lookup error,", err);
      failed += 1;
      continue;
    }

    // The same order every time, so a second run of the same day asks for the same sends
    for (const address of [...readers.keys()].sort()) {
      const orders = readers.get(address)!; // oldest first
      if (orders.some((o) => (o.abandoned_email_sent ?? []).includes(UNSUBSCRIBED))) continue;
      if (Date.now() - started > STOP_AFTER_MS) {
        notReached += 1;
        continue;
      }

      const first = orders[0];
      const newest = orders[orders.length - 1];
      const bought = orders.find((o) => o.status === "delivered" && o.access_token);
      // Paid, and the Protocol is not there yet (being built, or it failed): no link to offer
      const paying = !bought && orders.some((o) => ["paid", "failed"].includes(o.status ?? ""));
      const extras = (bought?.extras ?? {}) as OrderExtras;
      const name = [...orders].reverse().find((o) => o.name?.trim())?.name?.trim();

      const { subject, html } = letterEmail(issue, {
        name: esc(name ?? "there"),
        unsubscribeUrl: `${base}/api/unsubscribe?id=${newest.id}`,
        ...(bought
          ? {
              protocolUrl: `${base}/protocol/${bought.access_token}`,
              extrasUrl: `${base}/extras/${bought.access_token}`,
              owns: {
                program: Boolean(extras.program),
                partner: (extras.addons ?? []).includes("partner"),
                audio: (extras.addons ?? []).includes("audio"),
              },
            }
          : paying
            ? {}
            : { orderUrl: `${base}/order?id=${newest.id}` }),
      });

      try {
        const unsubscribeUrl = `${base}/api/unsubscribe?id=${newest.id}`;
        const { error } = await resend.emails.send(
          {
            from: FROM,
            replyTo: REPLY_TO,
            to: newest.email,
            subject,
            html,
            headers: {
              "List-Unsubscribe": `<${unsubscribeUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          },
          { idempotencyKey: `bloomia-letter-${issue.number}-${first.id}` }
        );
        if (error) throw new Error(error.message);
        sent += 1;
      } catch (err) {
        failed += 1;
        console.error(`newsletter: issue ${issue.number} not sent to order ${first.id}:`, err);
      }
      await new Promise((resolve) => setTimeout(resolve, BETWEEN_SENDS_MS));
    }
  }

  if (notReached) console.error(`newsletter: ran out of time, ${notReached} letters not sent today`);
  return NextResponse.json({ sent, failed, notReached }, { status: failed || notReached ? 500 : 200 });
}
