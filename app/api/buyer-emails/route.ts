// Emails to buyers, sent by a cron every hour (vercel.json): "session N is open" for a
// woman in the sleep program, and offers for what she has not added yet. Who gets which
// email, when and in what words is decided in lib/buyerSequence.ts; this sends it and
// records it.
//
// Only orders delivered since this was built get any of it: the webhook stamps
// extras.delivered_at at delivery, and earlier buyers do not have it.
// What was sent is kept in extras.buyer_emails.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sendBuyerEmail } from "@/lib/buyerEmail";
import { pickBuyerEmail } from "@/lib/buyerSequence";
import { updateExtras, type OrderExtras } from "@/lib/extras";
import { UNSUBSCRIBED } from "@/lib/leadSequence";
import { PROGRAM } from "@/lib/programContent";
import type { IntakeData } from "@/types/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;

// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "";
  const { data: orders, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, name, email, access_token, abandoned_email_sent, extras, intake_data")
    .eq("status", "delivered")
    .not("access_token", "is", null)
    .not("email", "is", null)
    .gte("updated_at", new Date(now - 100 * DAY_MS).toISOString())
    .limit(1000);

  if (error) {
    // Most likely the extras column has not been added yet (supabase/schema.sql)
    console.error("buyer-emails: query error", error);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  let sentCount = 0;
  for (const order of orders ?? []) {
    const extras = (order.extras ?? {}) as OrderExtras;
    if (!extras.delivered_at && !extras.program_started_at) continue;
    const token: string = order.access_token;
    const unsubscribed = ((order.abandoned_email_sent ?? []) as number[]).includes(UNSUBSCRIBED);

    // One email per order per run
    const { draft, skip, marketing } = pickBuyerEmail({
      extras,
      intake: (order.intake_data ?? {}) as IntakeData,
      unsubscribed,
      base,
      token,
      now,
    });
    if (!draft && !skip.length) continue;

    try {
      if (draft) {
        const unsubscribeUrl = `${base}/api/unsubscribe?id=${order.id}`;
        const { id: _id, ...email } = draft;
        void _id;
        await sendBuyerEmail({
          ...email,
          to: order.email,
          name: order.name ?? undefined,
          ...(marketing
            ? {
                footnoteHtml: `You are receiving this because you bought a Bloomia Protocol. <a href="${unsubscribeUrl}" style="color:#735563;">Unsubscribe from offers</a>`,
                headers: {
                  "List-Unsubscribe": `<${unsubscribeUrl}>`,
                  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
                },
              }
            : {}),
        });
        sentCount += 1;
      }
      const done = draft ? [draft.id] : [];
      // Announcing session N also covers the earlier ones she was not told about
      const earlier = draft && draft.id > 200 && draft.id < 300 ? PROGRAM.sessions.map((s) => 200 + s.number).filter((id) => id < draft!.id) : [];
      await updateExtras(order.id, (cur) => ({
        ...cur,
        buyer_emails: Array.from(new Set([...(cur.buyer_emails ?? []), ...skip, ...earlier, ...done])),
        ...(draft ? { last_buyer_email_at: new Date(now).toISOString() } : {}),
      }));
    } catch (err) {
      console.error(`buyer-emails: failed for order ${order.id}:`, err);
    }
  }

  return NextResponse.json({ sent: sentCount });
}
