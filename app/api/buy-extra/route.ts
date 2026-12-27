// Starts a Stripe checkout for something bought after the Protocol: an add-on she skipped,
// or the sleep program. She pays on Stripe's own page; no card is kept on file and nothing
// is ever charged without her going through checkout again.
//
// She is known either by the Stripe reference of her first purchase (the confirmation page
// has it in its address) or by her private link's token (her extras page, our emails).

import { NextRequest, NextResponse } from "next/server";
import { discountFor, stripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import { readExtras } from "@/lib/extras";
import { ADDONS, PROGRAMS, isAddonId, isProgramId } from "@/lib/offers";

export const runtime = "nodejs";

const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const item = String(body.item ?? "");
    const sessionId = typeof body.session_id === "string" ? body.session_id : "";
    const token = typeof body.token === "string" ? body.token : "";

    if (!isAddonId(item) && !isProgramId(item)) return refuse("Unknown item");

    let query = supabase.from("bloomia_protocol_orders").select("id, email, status, access_token");
    if (/^cs_(live|test)_[A-Za-z0-9]{20,}$/.test(sessionId)) query = query.eq("stripe_session_id", sessionId);
    else if (/^[A-Za-z0-9_-]{16,}$/.test(token)) query = query.eq("access_token", token);
    else return refuse("Unknown order");

    const { data: order, error } = await query.maybeSingle();
    if (error) {
      console.error("buy-extra lookup error:", error);
      return refuse("Lookup failed", 500);
    }
    if (!order) return refuse("Unknown order", 404);
    // Extras are for buyers. "pending" is a buyer whose payment Stripe has not confirmed to us yet.
    if (!["pending", "paid", "delivered", "failed"].includes(order.status)) return refuse("Not a paid order", 403);

    const extras = await readExtras(order.id);
    let name: string;
    let cents: number;
    let description: string;
    if (isAddonId(item)) {
      if ((extras.addons ?? []).includes(item)) return refuse("You already have this", 409);
      ({ name, cents } = ADDONS[item]);
      description = ADDONS[item].pitch;
    } else {
      if (extras.program === "full") return refuse("You already have the sleep program", 409);
      if (item === "rest" && extras.program !== "starter") return refuse("Not available", 409);
      if (item !== "rest" && extras.program === "starter") return refuse("You already have the first two weeks", 409);
      ({ name, cents } = PROGRAMS[item]);
      description = "One payment. No subscription.";
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    // Back to where she came from. The first purchase's reference is written out in full:
    // Stripe's own placeholder would put this new checkout's reference there instead.
    const back = sessionId ? `${baseUrl}/success?session_id=${sessionId}` : `${baseUrl}/extras/${token}`;
    const join = sessionId ? "&" : "?";

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: { currency: "usd", product_data: { name, description }, unit_amount: cents },
          quantity: 1,
        },
      ],
      mode: "payment",
      discounts: await discountFor(body.code),
      customer_email: order.email ?? undefined,
      metadata: { order_id: order.id, kind: "extra", item },
      success_url: `${back}${join}added=${item}`,
      cancel_url: `${back}${join}skipped=${item}`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("buy-extra error:", err);
    return refuse("Failed to start checkout", 500);
  }
}
