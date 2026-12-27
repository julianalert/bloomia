import { NextResponse } from "next/server";
import { renderPartnerPage } from "@/lib/renderPartnerPage";
import { sampleIntake } from "@/lib/sampleProtocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Dev-only preview of "A page for your partner" using the sample answers.
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return new Response(renderPartnerPage(sampleIntake, sampleIntake.name ?? "Sarah"), {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
