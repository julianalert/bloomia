// Unsubscribe from Bloomia's marketing emails: the abandoned-cart sequence, the weekly
// letter, and the offers sent to buyers. Emails about something she paid for still reach her.
//
// GET  /api/unsubscribe?id=<order id>  → a small page with a confirm button
//                                        (so a mail scanner that opens links
//                                        cannot unsubscribe someone by itself)
// POST /api/unsubscribe?id=<order id>  → unsubscribes. Used by that button and
//                                        by mail clients' one-click unsubscribe.

import { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";
import { UNSUBSCRIBED } from "@/lib/leadSequence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title: string, body: string, status = 200): Response {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<meta name="robots" content="noindex"/>
<title>${title} · Bloomia</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:#fff3ef;color:#371b2a;font-family:-apple-system,"Segoe UI",Arial,sans-serif;padding:24px;box-sizing:border-box}
  main{max-width:420px;background:#fffcf8;border:1px solid #eadbdc;border-radius:24px;padding:40px 32px;text-align:center}
  h1{margin:0 0 12px;font-family:Georgia,"Times New Roman",serif;font-weight:400;font-size:28px;line-height:1.15}
  p{margin:0 0 24px;font-size:16px;line-height:1.6;color:#735563}
  button{border:0;border-radius:80px;background:#a51947;color:#fff;font:600 16px -apple-system,"Segoe UI",Arial,sans-serif;padding:16px 32px;cursor:pointer}
  a{color:#a51947}
</style>
</head>
<body><main><h1>${title}</h1>${body}</main></body>
</html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

const notFound = () =>
  page(
    "That link didn't work",
    `<p>We couldn't find your details. Reply to any of our emails and we'll take you off the list by hand.</p>`,
    404
  );

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return notFound();

  return page(
    "Stop these emails?",
    `<p>You won't get any more letters, reminders or offers from Bloomia. If you have bought something, emails about what you bought still reach you.</p>
     <form method="post" action="/api/unsubscribe?id=${id}"><button type="submit">Unsubscribe</button></form>`
  );
}

export async function POST(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!UUID.test(id)) return notFound();

  const { data: order, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("abandoned_email_sent")
    .eq("id", id)
    .single();
  if (error || !order) return notFound();

  const sent: number[] = order.abandoned_email_sent ?? [];
  if (!sent.includes(UNSUBSCRIBED)) {
    const { error: updateError } = await supabase
      .from("bloomia_protocol_orders")
      .update({ abandoned_email_sent: [...sent, UNSUBSCRIBED] })
      .eq("id", id);
    if (updateError) {
      console.error("unsubscribe: update error", updateError);
      return page(
        "Something went wrong",
        `<p>We couldn't save that. Please try again, or reply to any of our emails and we'll do it by hand.</p>`,
        500
      );
    }
  }

  return page("You're unsubscribed", `<p>You won't get any more letters, reminders or offers from us.</p>`);
}
