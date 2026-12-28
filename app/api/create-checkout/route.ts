// Called when she clicks the pay button on /order.
// By this point the full intake is already in Supabase.
//
// The Protocol is always on the order; `addons` are the optional extras she ticked
// (lib/offers.ts). They travel in the Stripe session's metadata, and the webhook records
// what was actually paid for.

import { NextRequest, NextResponse } from "next/server";
import { checkoutBasics, stripe } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import { ADDONS, PROTOCOL, isAddonId, type AddonId } from "@/lib/offers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const orderId = body.orderId;
    const picked: unknown[] = Array.isArray(body.addons) ? body.addons : [];
    const addons = Array.from(new Set(picked.filter(isAddonId))) as AddonId[];

    const { data: order, error } = await supabase
      .from("bloomia_protocol_orders")
      .select("email, name, status")
      .eq("id", orderId)
      .single();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    // An old email link, opened after she bought: a second checkout would charge her again
    // and mark her delivered order as unpaid.
    if (["paid", "delivered", "failed"].includes(order.status ?? "")) {
      return NextResponse.json({ error: "Already paid" }, { status: 409 });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: PROTOCOL.name,
              description:
                "Know exactly where to start tomorrow morning. Ready in minutes, on screen and in your inbox.",
            },
            unit_amount: PROTOCOL.cents,
          },
          quantity: 1,
        },
        ...addons.map((id) => ({
          price_data: {
            currency: "usd",
            product_data: { name: ADDONS[id].name, description: ADDONS[id].pitch },
            unit_amount: ADDONS[id].cents,
          },
          quantity: 1,
        })),
      ],
      mode: "payment",
      ...(await checkoutBasics(body.code)),
      customer_email: order.email ?? undefined,
      metadata: { order_id: orderId, kind: "protocol", addons: addons.join(",") },
      success_url: `${process.env.NEXT_PUBLIC_BASE_URL}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL}/order?id=${orderId}`,
    });

    await supabase
      .from("bloomia_protocol_orders")
      .update({ stripe_session_id: session.id, status: "pending" })
      .eq("id", orderId);

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("create-checkout error:", err);
    return NextResponse.json({ error: "Failed to create checkout" }, { status: 500 });
  }
}
