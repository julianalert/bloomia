import { NextRequest } from "next/server";
import { supabase } from "@/lib/supabase";
import { renderProtocolPage } from "@/lib/renderProtocol";
import { readExtras } from "@/lib/extras";
import { IntakeData } from "@/types/intake";
import { ProtocolData } from "@/types/protocol";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function notice(title: string, body: string, status: number): Response {
  return htmlResponse(
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title} — Bloomia</title>
    <style>
      body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
        background:#F2EBE1; color:#2C2228; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif; }
      .box { max-width:460px; text-align:center; padding:40px 32px; }
      h1 { font-size:24px; font-weight:600; margin:0 0 12px; color:#1C1418; }
      p { font-size:15px; line-height:1.6; color:#4A3E44; margin:0; }
    </style></head>
    <body><div class="box"><h1>${title}</h1><p>${body}</p></div></body></html>`,
    status
  );
}

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const token = params.token;

  if (!token) {
    return notice("Not found", "This protocol link is invalid.", 404);
  }

  const { data: order, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, updated_at, intake_data, protocol_data, status")
    .eq("access_token", token)
    .single();

  if (error || !order) {
    return notice(
      "Protocol not found",
      "We couldn't find a protocol for this link. Please check the link in your email, or contact support.",
      404
    );
  }

  if (!order.protocol_data) {
    return notice(
      "Your protocol is on its way",
      "Your protocol is still being generated. Please check back shortly — you'll also receive an email once it's ready.",
      200
    );
  }

  try {
    const extras = await readExtras(order.id);
    const html = renderProtocolPage(
      order.intake_data as IntakeData,
      order.protocol_data as ProtocolData,
      // The cover carries the day it was delivered; updated_at moves whenever the order changes
      { id: order.id, issued: extras.delivered_at ?? order.updated_at }
    );
    // A way from the Protocol to the rest of what she has (her add-ons, the sleep program)
    const more = `<div class="bloomia-more" style="max-width:900px;margin:0 auto;padding:26px 20px 44px;text-align:center;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:15px;color:#735563;">
  More for you: <a href="/extras/${token}" style="color:#a51947;font-weight:600;">your extras and add-ons →</a>
</div>
<style>@media print{.bloomia-more{display:none}}</style>`;
    return htmlResponse(html.replace("</body>", `${more}\n</body>`));
  } catch (err) {
    console.error("protocol render error:", err);
    return notice(
      "Something went wrong",
      "We had trouble displaying your protocol. Please contact support and we'll sort it out right away.",
      500
    );
  }
}
