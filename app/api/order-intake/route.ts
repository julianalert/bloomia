// Asked by the order page when she arrives from one of our emails (/order?id=…), so the page
// is filled in from her saved assessment on any device, not only in the browser she took it in.
//
// She is known by her order's id, which only her own links carry. It travels in the body,
// not the address, so it is not kept in logs. The answer holds what the order page shows
// (her first name and her answers) and never her email address.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import type { IntakeData } from "@/types/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The answers the order page reads. Anything else stored on the order stays on the server. */
const SHOWN: (keyof IntakeData)[] = [
  "symptoms",
  "worst_symptom",
  "stage",
  "duration",
  "hrt",
  "conditions",
  "wake_freq",
  "diet",
  "activity",
  "goals",
  "age",
];

export interface SavedOrder {
  name: string;
  data: IntakeData;
  /** Already paid: there is nothing left to buy on the order page */
  paid: boolean;
}

export async function POST(req: NextRequest) {
  let id = "";
  try {
    id = String((await req.json()).id ?? "");
  } catch {
    /* no body: refused below */
  }
  if (!UUID.test(id)) return NextResponse.json({ error: "Unknown order" }, { status: 400 });

  const { data: order, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("name, status, intake_data")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("order-intake error:", error);
    return NextResponse.json({ error: "Lookup failed" }, { status: 500 });
  }
  if (!order) return NextResponse.json({ error: "Unknown order" }, { status: 404 });

  const intake = (order.intake_data ?? {}) as IntakeData;
  const data = Object.fromEntries(SHOWN.filter((key) => intake[key] !== undefined).map((key) => [key, intake[key]]));
  const body: SavedOrder = {
    name: (order.name ?? intake.name ?? "").trim(),
    data: data as IntakeData,
    paid: ["paid", "delivered", "failed"].includes(order.status ?? ""),
  };
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
