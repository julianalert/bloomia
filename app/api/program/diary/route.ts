// Saves one morning of the sleep diary (app/program/[token]/DiaryForm.tsx).
//
// The date is the morning it is filled in for, as her own clock has it: the server cannot
// know her time zone, so it accepts her date as long as it is today somewhere on Earth
// (the server's UTC date, a day either side). Older nights cannot be rewritten, which is
// what keeps the sleep window stable from one day to the next (lib/sleepWindow.ts).

import { NextRequest, NextResponse } from "next/server";
import { updateExtras } from "@/lib/extras";
import { dayNumber, isDate, parseDiaryEntry } from "@/lib/sleepWindow";
import { programOrder, trackOf } from "@/app/program/access";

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
  if (trackOf(order.extras) === "unanswered") {
    return fail("Please answer the safety questions on your program page first.", 403);
  }

  const date = body.date;
  if (!isDate(date)) return fail("The date could not be read.", 400);
  const serverDay = dayNumber(new Date().toISOString().slice(0, 10));
  if (Math.abs(dayNumber(date) - serverDay) > 1) {
    return fail("The diary can only be filled in for this morning. Please check the date on your phone.", 400);
  }

  const parsed = parseDiaryEntry(body.entry);
  if ("error" in parsed) return fail(parsed.error, 400);

  try {
    await updateExtras(order.id, (current) => ({
      ...current,
      diary: { ...(current.diary ?? {}), [date]: parsed.entry },
    }));
  } catch (err) {
    console.error("program/diary error:", err);
    return fail("We could not save your diary. Please try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
