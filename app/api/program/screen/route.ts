// Saves her answers to the safety questions asked before the sleep program starts
// (app/program/[token]/ScreenForm.tsx). A yes to any of them puts her on the track without
// the sleep window. Answered once: a second answer is refused, so the window cannot be
// switched on by answering again.

import { NextRequest, NextResponse } from "next/server";
import { updateExtras } from "@/lib/extras";
import { PROGRAM } from "@/lib/programContent";
import { programOrder } from "@/app/program/access";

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
  if (order.extras.program_screen) return fail("You have already answered these questions.", 409);

  // Exactly one true or false for each question, and nothing else
  const answers = body.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    return fail("Please answer every question.", 400);
  }
  const given = answers as Record<string, unknown>;
  const ids = PROGRAM.screen.map((q) => q.id);
  if (Object.keys(given).some((key) => !ids.includes(key))) return fail("Unknown question.", 400);
  const clean: Record<string, boolean> = {};
  for (const id of ids) {
    const value = given[id];
    if (typeof value !== "boolean") return fail("Please answer every question.", 400);
    clean[id] = value;
  }

  try {
    // Keeps the first answers if two requests arrive together
    await updateExtras(order.id, (current) =>
      current.program_screen ? current : { ...current, program_screen: clean }
    );
  } catch (err) {
    console.error("program/screen error:", err);
    return fail("We could not save your answers. Please try again.", 500);
  }
  return NextResponse.json({ ok: true });
}
