// The abandoned-cart emails, sent by a cron every 15 minutes (vercel.json): everyone who
// gave her email at the end of the assessment and has not paid. What the emails say, and
// the schedule, are in lib/leadEmails.ts; this decides who is due which one.
//
//   status "incomplete"  finished the assessment, has not pressed pay
//   status "pending"     pressed pay, left the payment page unpaid
//
// Both get the same sequence. A pending order also gets "did something go wrong?" once.
//
// An order's updated_at is the time of its last change: the last answer saved, the moment
// she pressed pay, or the last email sent (each send stamps it). Every wait counts from it.

import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabase } from "@/lib/supabase";
import { stripe } from "@/lib/stripe";
import { isAddonId, type AddonId } from "@/lib/offers";
import { UNSUBSCRIBED } from "@/lib/leadSequence";
import {
  AFTER_LEGACY_ID,
  CHECKOUT_EMAIL,
  CHECKOUT_EMAIL_DELAY_HOURS,
  CHECKOUT_EMAIL_WINDOW_HOURS,
  FROM,
  LEGACY_FINAL_ID,
  LEGACY_IDS,
  REPLY_TO,
  SEQUENCE,
  START_WINDOW_DAYS,
  WELCOME_DELAY_HOURS,
  esc,
  type SequenceStep,
} from "@/lib/leadEmails";

export const runtime = "nodejs";

const resend = new Resend(process.env.RESEND_API_KEY);

/** The email she is due now, if any. */
function nextStep(pending: boolean, alreadySent: number[], hoursSince: number): SequenceStep | null {
  if (alreadySent.includes(LEGACY_FINAL_ID)) return null;

  // She has just left the payment page: that email comes before whatever was next, once
  if (pending && !alreadySent.includes(CHECKOUT_EMAIL.id)) {
    if (hoursSince < CHECKOUT_EMAIL_DELAY_HOURS) return null;
    if (hoursSince <= CHECKOUT_EMAIL_WINDOW_HOURS) return CHECKOUT_EMAIL;
  }

  // Where she is in the sequence: the last of its emails she has had
  let last = -1;
  SEQUENCE.forEach((step, i) => {
    if (alreadySent.includes(step.id)) last = i;
  });
  // "Did something go wrong?" as a first email stands in for the welcome
  if (last === -1 && alreadySent.includes(CHECKOUT_EMAIL.id)) last = 0;
  if (alreadySent.some((n) => LEGACY_IDS.includes(n))) {
    last = Math.max(last, SEQUENCE.findIndex((step) => step.id === AFTER_LEGACY_ID) - 1);
  }

  const next = SEQUENCE[last + 1];
  if (!next) return null; // sequence finished
  if (last === -1) {
    if (hoursSince > START_WINDOW_DAYS * 24) return null;
    return hoursSince >= WELCOME_DELAY_HOURS ? next : null;
  }
  return hoursSince >= (next.day - SEQUENCE[last].day) * 24 ? next : null;
}

/**
 * What Stripe knows about the payment page she left: whether she paid after all, and the
 * add-ons she had ticked. null when Stripe cannot be asked: no email goes out on a guess.
 */
async function cartAtStripe(sessionId: string | null): Promise<{ paid: boolean; addons: AddonId[] } | null> {
  if (!sessionId) return { paid: false, addons: [] };
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return {
      paid: session.payment_status === "paid" || session.status === "complete",
      addons: (session.metadata?.addons ?? "").split(",").filter(isAddonId),
    };
  } catch (err) {
    console.error(`abandoned-cart: could not read checkout ${sessionId}`, err);
    return null;
  }
}

// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

  // Orders that finished the assessment (the email is its last screen), not
  // paid, untouched for at least 1h
  const { data: candidates, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, name, email, status, stripe_session_id, created_at, updated_at, abandoned_email_sent, intake_data")
    .in("status", ["incomplete", "pending"])
    .not("email", "is", null)
    .lt("updated_at", oneHourAgo);

  if (error) {
    console.error("abandoned-cart: query error", error);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  if (!candidates?.length) {
    return NextResponse.json({ sent: 0 });
  }

  // One woman can have several orders: she took the assessment again on her phone, or came
  // back months later. A buyer gets none of these emails for an older unpaid order, and an
  // address with several unpaid orders gets them for the newest only.
  const addresses = Array.from(new Set(candidates.flatMap((c) => [c.email as string, (c.email as string).toLowerCase()])));
  const buyers = new Set<string>();
  for (let i = 0; i < addresses.length; i += 100) {
    const { data: bought, error: boughtError } = await supabase
      .from("bloomia_protocol_orders")
      .select("email")
      .in("status", ["paid", "delivered", "failed"])
      .in("email", addresses.slice(i, i + 100));
    if (boughtError) {
      // Without this answer a buyer could be told she has not finished her order: send nothing this run
      console.error("abandoned-cart: buyer lookup error", boughtError);
      return NextResponse.json({ error: "DB error" }, { status: 500 });
    }
    for (const row of bought ?? []) if (row.email) buyers.add(row.email.toLowerCase());
  }
  const newestFirst = [...candidates].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const seen = new Set<string>();

  let sent = 0;

  for (const order of newestFirst) {
    const address = (order.email as string).toLowerCase();
    if (buyers.has(address) || seen.has(address)) continue;
    seen.add(address);

    const hoursSince = (now.getTime() - new Date(order.updated_at).getTime()) / 3_600_000;
    const alreadySent: number[] = order.abandoned_email_sent ?? [];
    if (alreadySent.includes(UNSUBSCRIBED)) continue;

    const pending = order.status === "pending";
    const step = nextStep(pending, alreadySent, hoursSince);
    if (!step) continue;

    let cartAddons: AddonId[] = [];
    if (pending) {
      const cart = await cartAtStripe(order.stripe_session_id);
      if (!cart) continue; // Stripe did not answer: try again on the next run
      if (cart.paid) {
        // She paid and the order was never marked: the webhook did not reach us. She is
        // owed a Protocol, not a reminder (/api/admin/trigger-protocol builds it by hand).
        console.error(`abandoned-cart: order ${order.id} is PAID at Stripe but still pending here`);
        continue;
      }
      cartAddons = cart.addons;
    }

    const base = process.env.NEXT_PUBLIC_BASE_URL;
    const unsubscribeUrl = `${base}/api/unsubscribe?id=${order.id}`;
    // The link back re-ticks what she had added, so her order is as she left it
    const url = `${base}/order?id=${order.id}${cartAddons.length ? `&addons=${cartAddons.join(",")}` : ""}`;
    const { subject, html } = step.build({
      name: esc(order.name ?? "there"),
      url,
      unsubscribeUrl,
      symptoms: order.intake_data?.symptoms ?? [],
      severity: order.intake_data?.severity ?? {},
      worst: order.intake_data?.worst_symptom,
      reachedCheckout: pending,
      cartAddons,
    });

    try {
      const { error: sendError } = await resend.emails.send({
        from: FROM,
        replyTo: REPLY_TO,
        to: order.email,
        subject,
        html,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      if (sendError) throw new Error(sendError.message);

      // A pending order that gets another email first was too late for "did something go
      // wrong?": it is marked as done, or the stamp below would make it look due again.
      const done =
        pending && step.id !== CHECKOUT_EMAIL.id && !alreadySent.includes(CHECKOUT_EMAIL.id)
          ? [step.id, CHECKOUT_EMAIL.id]
          : [step.id];

      // Stamp updated_at so the next wait counts from this send. The status is checked
      // again: if she paid while this ran, her order is left exactly as the payment set it.
      await supabase
        .from("bloomia_protocol_orders")
        .update({
          abandoned_email_sent: [...alreadySent, ...done],
          updated_at: now.toISOString(),
        })
        .eq("id", order.id)
        .eq("status", order.status);
      sent++;
    } catch (err) {
      console.error(`abandoned-cart: failed to send email ${step.id} to ${order.email}`, err);
    }
  }

  return NextResponse.json({ sent });
}
