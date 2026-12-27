// Stripe tells us here that a payment went through. Two kinds of checkout exist
// (the session's metadata.kind says which):
//
//   protocol  the first purchase on /order: the Protocol, plus any add-ons ticked there
//   extra     something bought afterwards: an add-on, or the sleep program
//
// Stripe is answered at once and the work runs in the background.

import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { waitUntil } from "@vercel/functions";
import { stripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import { generateProtocol } from "@/lib/generateProtocol";
import { deliverProtocol } from "@/lib/deliverProtocol";
import { sendBuyerEmail } from "@/lib/buyerEmail";
import { updateExtras } from "@/lib/extras";
import { ADDONS, isAddonId, isProgramId, type AddonId } from "@/lib/offers";
import { IntakeData } from "@/types/intake";
import Stripe from "stripe";

export const runtime = "nodejs";

const base = () => process.env.NEXT_PUBLIC_BASE_URL;

/**
 * Her private link's token. Made once: it is only written where none exists, then read back,
 * so two payments confirmed in the same second (the Protocol and the sleep program) agree on it.
 */
async function tokenFor(orderId: string): Promise<string> {
  await supabase
    .from("bloomia_protocol_orders")
    .update({ access_token: randomBytes(24).toString("base64url") })
    .eq("id", orderId)
    .is("access_token", null);
  const { data, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("access_token")
    .eq("id", orderId)
    .single();
  if (error || !data?.access_token) throw new Error("No access token for order");
  return data.access_token;
}

async function processOrder(orderId: string, stripeSessionId: string, addons: AddonId[]) {
  try {
    const { data: order, error } = await supabase
      .from("bloomia_protocol_orders")
      .select("intake_data, email, name, status, access_token")
      .eq("id", orderId)
      .single();

    if (error || !order) throw new Error("Order not found");
    // Stripe can send the same event twice: she already has her Protocol
    if (order.status === "delivered") return;

    // Her private link exists from the moment she has paid, so anything she buys while the
    // Protocol is still being written (the sleep program) has an address to live at.
    const accessToken = await tokenFor(orderId);

    await supabase
      .from("bloomia_protocol_orders")
      .update({ status: "paid", stripe_session_id: stripeSessionId })
      .eq("id", orderId);

    // What she paid for is recorded before anything that can fail
    let notRecorded: string | null = null;
    if (addons.length) {
      try {
        await updateExtras(orderId, (cur) => ({
          ...cur,
          addons: Array.from(new Set([...(cur.addons ?? []), ...addons])),
        }));
      } catch (err) {
        notRecorded = `PAID ADD-ONS NOT RECORDED (${addons.join(", ")}): ${String(err)}`;
        console.error(`✗ ${notRecorded} — order ${orderId}`);
      }
    }

    // The buyer is waiting on the confirmation page, so a failed attempt (the model's answer
    // cut short or not valid JSON, a network error) gets one more try before the order is
    // marked failed and needs a hand (/api/admin/trigger-protocol).
    const intake = order.intake_data as IntakeData;
    const protocol = await generateProtocol(intake).catch((err) => {
      console.error(`Protocol generation failed once, trying again — order ${orderId}:`, err);
      return generateProtocol(intake);
    });

    await supabase
      .from("bloomia_protocol_orders")
      .update({
        status: "delivered",
        protocol_data: protocol,
        ...(notRecorded ? { error_message: notRecorded } : {}),
      })
      .eq("id", orderId);

    // The date on the Protocol's cover, and day 0 of the buyer emails. Not having it is not fatal.
    await updateExtras(orderId, (cur) => ({ ...cur, delivered_at: cur.delivered_at ?? new Date().toISOString() })).catch(
      (err) => console.error(`extras: delivery time not stored — order ${orderId}:`, err)
    );

    const protocolUrl = `${base()}/protocol/${accessToken}`;
    // Her Protocol is built and open on the confirmation page. If the email is refused, the
    // order stays delivered and the reason is kept, so the link can be sent to her by hand.
    try {
      await deliverProtocol(
        protocolUrl,
        order.email,
        order.name,
        addons.length && !notRecorded
          ? { url: `${base()}/extras/${accessToken}`, names: addons.map((id) => ADDONS[id].name.toLowerCase()) }
          : undefined
      );
    } catch (err) {
      console.error(`✗ Delivery email failed — order ${orderId}:`, err);
      await supabase
        .from("bloomia_protocol_orders")
        .update({ error_message: `DELIVERY EMAIL NOT SENT: ${String(err)}` })
        .eq("id", orderId);
    }

    console.log(`✓ Protocol delivered — order ${orderId} — ${protocolUrl}`);
  } catch (err) {
    console.error(`✗ Protocol generation failed — order ${orderId}:`, err);
    await supabase
      .from("bloomia_protocol_orders")
      .update({ status: "failed", error_message: String(err) })
      .eq("id", orderId);
  }
}

/** Something bought after the Protocol: record it, then tell her where it is. */
async function recordExtra(orderId: string, item: string) {
  try {
    const { data: order, error } = await supabase
      .from("bloomia_protocol_orders")
      .select("email, name")
      .eq("id", orderId)
      .single();
    if (error || !order) throw new Error("Order not found");

    const token = await tokenFor(orderId);

    if (isAddonId(item)) {
      await updateExtras(orderId, (cur) => ({
        ...cur,
        addons: Array.from(new Set([...(cur.addons ?? []), item])),
        // She gets a confirmation now: the next offer waits (lib/buyerSequence.ts)
        last_buyer_email_at: new Date().toISOString(),
      }));
      await sendBuyerEmail({
        to: order.email,
        name: order.name,
        subject: `Your ${ADDONS[item].name.toLowerCase()} is ready`,
        heading: `${ADDONS[item].name}: ready for you.`,
        paragraphs: ["Thank you. It is waiting on your extras page, next to your Protocol."],
        button: { label: "Open my extras", url: `${base()}/extras/${token}` },
      });
    } else if (isProgramId(item)) {
      const now = new Date().toISOString();
      await updateExtras(orderId, (cur) => ({
        ...cur,
        // "rest" completes a starter; a full program is never downgraded
        program: item === "starter" && cur.program !== "full" ? "starter" : "full",
        program_started_at: cur.program_started_at ?? now,
        last_buyer_email_at: now,
      }));
      await sendBuyerEmail({
        to: order.email,
        name: order.name,
        subject: item === "rest" ? "The rest of your sleep program is open" : "Your sleep program starts tonight",
        heading: item === "rest" ? "Weeks 3 to 8 are yours." : "Your sleep program is open.",
        paragraphs:
          item === "rest"
            ? ["Thank you. Your remaining sessions open on the same schedule as before, and your sleep diary carries on where you left it."]
            : [
                "Thank you. Session 1 is open now and takes about ten minutes to read.",
                "It starts with a few safety questions, then one thing to do tonight. The next session opens in a week, and we will email you when it does.",
              ],
        button: { label: "Open my sleep program", url: `${base()}/program/${token}` },
      });
    } else {
      throw new Error(`Unknown item "${item}"`);
    }
    console.log(`✓ Extra recorded — order ${orderId} — ${item}`);
  } catch (err) {
    const note = `PAID EXTRA NOT DELIVERED (${item}): ${String(err)}`;
    console.error(`✗ ${note} — order ${orderId}`);
    await supabase.from("bloomia_protocol_orders").update({ error_message: note }).eq("id", orderId);
  }
}

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature")!;

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Webhook signature failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const orderId = session.metadata?.order_id;

    if (!orderId) {
      console.error("No order_id in session metadata");
      return NextResponse.json({ received: true });
    }

    // Acknowledge Stripe immediately — the work runs in the background
    // with no timeout pressure regardless of how long Claude takes.
    if (session.metadata?.kind === "extra") {
      waitUntil(recordExtra(orderId, session.metadata.item ?? ""));
    } else {
      const addons = (session.metadata?.addons ?? "").split(",").filter(isAddonId);
      waitUntil(processOrder(orderId, session.id, addons));
    }
  }

  return NextResponse.json({ received: true });
}
