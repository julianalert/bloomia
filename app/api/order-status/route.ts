// Asked by the confirmation page (/success) every few seconds, so a buyer's Protocol can open
// on screen as soon as it is built instead of waiting for the email.
//
// The buyer is known by the Stripe checkout reference in the address Stripe sent her back to.
// Only she has it, and it only ever answers with a Protocol link once the order is paid and
// the Protocol is stored. It travels in the body, not the address, so it is not kept in logs.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { readExtras } from "@/lib/extras";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type OrderState = "building" | "ready" | "failed";

/** What she can open besides the Protocol, once she has paid */
export interface OrderStatus {
  state: OrderState;
  url?: string;
  /** Sleep program bought, and where it lives */
  program?: "full" | "starter";
  programUrl?: string;
  /** Her extras page, when she has add-ons */
  extrasUrl?: string;
}

const answer = (body: OrderStatus, status = 200) =>
  NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: NextRequest) {
  let reference = "";
  try {
    reference = String((await req.json()).session_id ?? "");
  } catch {
    /* no body: refused below */
  }
  if (!/^cs_(live|test)_[A-Za-z0-9]{20,}$/.test(reference)) {
    return NextResponse.json({ error: "Unknown order" }, { status: 400 });
  }

  const { data: order, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, status, access_token")
    .eq("stripe_session_id", reference)
    .maybeSingle();

  if (error) {
    console.error("order-status error:", error);
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
  if (!order) return NextResponse.json({ error: "Unknown order" }, { status: 404 });

  // Her private link exists from the moment the payment is confirmed
  const token: string | null = ["paid", "delivered", "failed"].includes(order.status) ? order.access_token : null;
  const extras = token ? await readExtras(order.id) : {};
  const owned: Partial<OrderStatus> = token
    ? {
        ...(extras.program ? { program: extras.program, programUrl: `/program/${token}` } : {}),
        ...((extras.addons ?? []).length ? { extrasUrl: `/extras/${token}` } : {}),
      }
    : {};

  if (order.status === "delivered" && order.access_token) {
    return answer({ state: "ready", url: `/protocol/${order.access_token}`, ...owned });
  }
  if (order.status === "failed") return answer({ state: "failed", ...owned });
  // pending (Stripe has not told us yet) or paid (being written)
  return answer({ state: "building", ...owned });
}
