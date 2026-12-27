// Her partner page: only for an order that bought it.

import { NextRequest } from "next/server";
import { hasAddon, orderByToken } from "@/lib/extras";
import { renderPartnerPage } from "@/lib/renderPartnerPage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

const notice = (title: string, text: string, status: number) =>
  html(
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${title} — Bloomia</title></head>
    <body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8eeeb;color:#371b2a;font-family:-apple-system,'Segoe UI',Arial,sans-serif;">
    <div style="max-width:460px;text-align:center;padding:40px 32px;"><h1 style="font-size:24px;margin:0 0 12px;">${title}</h1><p style="font-size:15px;line-height:1.6;color:#594450;margin:0;">${text}</p></div></body></html>`,
    status
  );

export async function GET(_req: NextRequest, { params }: { params: { token: string } }) {
  const order = await orderByToken(params.token);
  if (!order) return notice("Not found", "This link is not valid. Please use the link in your email.", 404);
  if (!hasAddon(order.extras, "partner")) {
    return notice("Not on this order", `This order does not include the partner page. You can add it from <a href="/extras/${params.token}" style="color:#a51947;">your extras</a>.`, 403);
  }
  return html(renderPartnerPage(order.intake, order.name));
}
