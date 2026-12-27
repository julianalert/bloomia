// Saves the time she gets up every day (app/program/[token]/RiseTimeForm.tsx). She picks
// it in session 2, so it is refused until she can open that session.

import { NextRequest, NextResponse } from "next/server";
import { updateExtras } from "@/lib/extras";
import { isTime } from "@/lib/sleepWindow";
import { planAccess, programOrder } from "@/app/program/access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return fail("The request could not be read.", 400);
  }

  const found = await programOrder(body.token);
  if ("error" in found) return fail(found.error, found.status);
  const { order } = found;

  const access = planAccess(order.extras);
  if (access.state === "needs_screen") {
    return fail("Please answer the safety questions on your program page first.", 403);
  }
  if (access.state !== "open") return fail("Your getting-up time is set in session 2, which is not open yet.", 403);

  const riseTime = body.riseTime;
  if (!isTime(riseTime)) return fail("Please choose a time.", 400);

  try {
    await updateExtras(order.id, (current) => ({ ...current, rise_time: riseTime }));
  } catch (err) {
    console.error("program/rise-time error:", err);
    return fail("We could not save your getting-up time. Please try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
