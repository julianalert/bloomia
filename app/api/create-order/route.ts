// Called on the first answer saved: creates the order record with what has
// been answered so far. Returns orderId, which the browser keeps in sessionStorage.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const { stepData, currentStep } = await req.json();

    const { data, error } = await supabase
      .from("bloomia_protocol_orders")
      .insert({
        intake_data: stepData,
        status: "incomplete",
        current_step: Number.isInteger(currentStep) && currentStep > 0 ? currentStep : 1,
      })
      .select("id")
      .single();

    if (error) throw error;

    return NextResponse.json({ orderId: data.id });
  } catch (err) {
    console.error("create-order error:", err);
    return NextResponse.json({ error: "Failed to create order" }, { status: 500 });
  }
}
