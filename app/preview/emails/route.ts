// Dev-only: every email Bloomia sends on a schedule, to read before it reaches anyone.
//
//   /preview/emails                          the list, and who gets what on which day
//   /preview/emails?e=lead&id=101            one lead or cart email
//   /preview/emails?e=buyer&who=audio&id=302 one buyer email, as that buyer would get it
//   /preview/emails?e=letter&id=3            one weekly letter (&as=buyer for a buyer's P.S.)
//
// Nothing is sent and nothing is read from or written to the database: the buyers are made
// up here, and the timelines come from running the same code the cron runs
// (lib/buyerSequence.ts), one hour at a time.

import { NextRequest, NextResponse } from "next/server";
import { buyerEmailHtml } from "@/lib/buyerEmail";
import { buyerOffers, pickBuyerEmail, sessionEmail } from "@/lib/buyerSequence";
import type { OrderExtras } from "@/lib/extras";
import { CHECKOUT_EMAIL, CHECKOUT_EMAIL_DELAY_HOURS, SEQUENCE, WELCOME_DELAY_HOURS, type Lead } from "@/lib/leadEmails";
import { ISSUES, letterDay, letterEmail } from "@/lib/newsletter";
import type { AddonId } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";
import type { IntakeData } from "@/types/intake";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BASE = "https://example.test";
const TOKEN = "sample-order-preview-0000";
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const hardNights: IntakeData = {
  name: "Sarah",
  symptoms: ["sleep", "mood", "fatigue", "anxiety"],
  worst_symptom: "sleep",
  wake_freq: "3–4 times",
  severity: { sleep: 3, mood: 3, fatigue: 2, anxiety: 2 },
};
const otherThings: IntakeData = {
  name: "Sarah",
  symptoms: ["mood", "brain_fog", "weight", "sleep"],
  worst_symptom: "mood",
  wake_freq: "1–2 times",
  severity: { mood: 3, brain_fog: 2, weight: 2, sleep: 1 },
};
const sleepsWell: IntakeData = {
  name: "Sarah",
  symptoms: ["brain_fog", "weight", "hot_flashes"],
  worst_symptom: "brain_fog",
  wake_freq: "Never / rarely",
  severity: { brain_fog: 3, weight: 2, hot_flashes: 2 },
};

interface Buyer {
  key: string;
  label: string;
  intake: IntakeData;
  addons?: AddonId[];
  program?: "full" | "starter";
}

const BUYERS: Buyer[] = [
  { key: "protocol-nights", label: "Protocol only · her nights are the hardest part", intake: hardNights },
  { key: "protocol-other", label: "Protocol only · something else is the hardest part", intake: otherThings },
  { key: "protocol-sleeps", label: "Protocol only · she told us she sleeps well", intake: sleepsWell },
  { key: "audio", label: "Protocol + audio pack", intake: hardNights, addons: ["audio"] },
  { key: "partner", label: "Protocol + partner page", intake: otherThings, addons: ["partner"] },
  { key: "both", label: "Protocol + both add-ons", intake: hardNights, addons: ["partner", "audio"] },
  { key: "starter", label: "Protocol + first two weeks of the sleep program", intake: hardNights, program: "starter" },
  { key: "full", label: "Protocol + the 8-week sleep program", intake: hardNights, program: "full" },
  {
    key: "everything",
    label: "Protocol + both add-ons + the 8-week sleep program",
    intake: hardNights,
    addons: ["partner", "audio"],
    program: "full",
  },
];

function extrasAtDelivery(buyer: Buyer, deliveredAt: number): OrderExtras {
  const iso = new Date(deliveredAt).toISOString();
  return {
    delivered_at: iso,
    ...(buyer.addons ? { addons: buyer.addons } : {}),
    // Bought on the confirmation page, minutes after the Protocol: she gets a confirmation then
    ...(buyer.program ? { program: buyer.program, program_started_at: iso, last_buyer_email_at: iso } : {}),
  };
}

interface Sent {
  day: number;
  id: number;
  subject: string;
  marketing: boolean;
}

/** What the hourly cron would send this buyer over `days` days, if she buys nothing more. */
function timeline(buyer: Buyer, days = 60): Sent[] {
  const start = Date.UTC(2027, 0, 4, 9);
  let extras = extrasAtDelivery(buyer, start);
  const out: Sent[] = [];
  for (let now = start + HOUR_MS; now <= start + days * DAY_MS; now += HOUR_MS) {
    const { draft, skip, marketing } = pickBuyerEmail({
      extras,
      intake: buyer.intake,
      unsubscribed: false,
      base: BASE,
      token: TOKEN,
      now,
    });
    if (!draft && !skip.length) continue;
    // Recorded the way app/api/buyer-emails records it
    const earlier =
      draft && draft.id > 200 && draft.id < 300
        ? PROGRAM.sessions.map((s) => 200 + s.number).filter((id) => id < draft.id)
        : [];
    extras = {
      ...extras,
      buyer_emails: Array.from(new Set([...(extras.buyer_emails ?? []), ...skip, ...earlier, ...(draft ? [draft.id] : [])])),
      ...(draft ? { last_buyer_email_at: new Date(now).toISOString() } : {}),
    };
    if (draft) out.push({ day: Math.floor((now - start) / DAY_MS), id: draft.id, subject: draft.subject, marketing });
  }
  return out;
}

function lead(cartAddons: AddonId[] = [], reachedCheckout = false): Lead {
  return {
    reachedCheckout,
    name: "Sarah",
    url: `${BASE}/order?id=…`,
    unsubscribeUrl: `${BASE}/api/unsubscribe?id=…`,
    symptoms: hardNights.symptoms ?? [],
    severity: {},
    worst: hardNights.worst_symptom,
    cartAddons,
  };
}

const html = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function index(): string {
  const leadRows = SEQUENCE.map(
    (step) =>
      `<tr><td>${step.day === 0 ? `${WELCOME_DELAY_HOURS}h after the assessment` : `Day ${step.day}`}</td><td>${step.id}</td><td><a href="?e=lead&id=${step.id}">${esc(step.build(lead()).subject)}</a></td></tr>`
  ).join("");
  const cartRows = `<tr><td>${CHECKOUT_EMAIL_DELAY_HOURS}h after she left the payment page</td><td>${CHECKOUT_EMAIL.id}</td><td><a href="?e=lead&id=${CHECKOUT_EMAIL.id}">${esc(CHECKOUT_EMAIL.build(lead()).subject)}</a> · <a href="?e=lead&id=${CHECKOUT_EMAIL.id}&addons=partner,audio">with add-ons in her cart</a></td></tr>`;

  const letterRows = ISSUES.map(
    (issue) =>
      `<tr><td>Day ${letterDay(issue)}</td><td>${issue.number}</td><td><a href="?e=letter&id=${issue.number}">${esc(issue.subject)}</a> · <a href="?e=letter&id=${issue.number}&as=buyer">as a buyer</a>${issue.psExtra ? ` · <a href="?e=letter&id=${issue.number}&as=owner">as a buyer who has the ${issue.psExtra.item === "program" ? "sleep program" : issue.psExtra.item === "partner" ? "partner page" : "audio pack"}</a>` : ""}</td></tr>`
  ).join("");

  const buyers = BUYERS.map((buyer) => {
    const rows = timeline(buyer)
      .map(
        (sent) =>
          `<tr><td>Day ${sent.day}</td><td>${sent.id}</td><td><a href="?e=buyer&who=${buyer.key}&id=${sent.id}">${esc(sent.subject)}</a></td><td>${sent.marketing ? "offer" : "program"}</td></tr>`
      )
      .join("");
    return `<h3>${esc(buyer.label)}</h3>${rows ? `<table>${rows}</table>` : "<p>Nothing: she has everything.</p>"}`;
  }).join("");

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Bloomia emails</title>
<style>
  body{font:15px/1.5 -apple-system,"Segoe UI",Arial,sans-serif;color:#371b2a;background:#fffcf8;max-width:860px;margin:0 auto;padding:32px 20px 80px}
  h1{font:400 30px Georgia,serif;margin:0 0 4px} h2{font:400 22px Georgia,serif;margin:40px 0 4px} h3{font-size:15px;margin:24px 0 6px}
  p{margin:0 0 12px;color:#735563} table{border-collapse:collapse;width:100%} td{padding:6px 10px;border-top:1px solid #eadbdc;vertical-align:top}
  td:first-child{width:230px;color:#735563} td:nth-child(2){width:44px;color:#735563} a{color:#a51947}
</style></head><body>
<h1>Bloomia emails</h1>
<p>Sample people, nothing sent. The delivery email and the "your extra is ready" confirmations go out at the moment of purchase and are not listed.</p>

<h2>Before she buys</h2>
<h3>Abandoned cart: gave her email, has not paid</h3>
<table>${leadRows}</table>
<h3>Also, once, if she pressed pay and left the payment page</h3>
<table>${cartRows}</table>

<h2>The weekly letter</h2>
<p>To everyone who gave her email, bought or not. Days count from the day she gave it. Only the P.S. changes with what she has.</p>
<table>${letterRows}</table>

<h2>After she buys</h2>
<p>Days count from the delivery of her Protocol. Each list is what she gets if she buys nothing more: an offer stops the moment she owns the thing.</p>
${buyers}
</body></html>`;
}

export async function GET(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const params = req.nextUrl.searchParams;
  const kind = params.get("e");
  const id = Number(params.get("id"));

  if (kind === "lead") {
    const step = [...SEQUENCE, CHECKOUT_EMAIL].find((s) => s.id === id);
    if (!step) return html("Unknown email", 404);
    const addons = (params.get("addons") ?? "").split(",").filter((a): a is AddonId => a === "partner" || a === "audio");
    return html(step.build(lead(addons, id === CHECKOUT_EMAIL.id)).html);
  }

  if (kind === "letter") {
    const issue = ISSUES.find((i) => i.number === id);
    if (!issue) return html("Unknown letter", 404);
    const as = params.get("as");
    return html(
      letterEmail(issue, {
        name: "Sarah",
        unsubscribeUrl: `${BASE}/api/unsubscribe?id=…`,
        ...(as
          ? {
              protocolUrl: `${BASE}/protocol/${TOKEN}`,
              extrasUrl: `${BASE}/extras/${TOKEN}`,
              owns: as === "owner" ? { program: true, partner: true, audio: true } : {},
            }
          : { orderUrl: `${BASE}/order?id=…` }),
      }).html
    );
  }

  if (kind === "buyer") {
    const buyer = BUYERS.find((b) => b.key === params.get("who"));
    if (!buyer) return html("Unknown buyer", 404);
    // Late enough that every email is due, so any of them can be shown
    const start = Date.UTC(2027, 0, 4, 9);
    const now = start + 59 * DAY_MS;
    const extras = extrasAtDelivery(buyer, start);
    const draft =
      id > 200 && id < 300
        ? sessionEmail(extras, PROGRAM.sessions.map((s) => 200 + s.number).filter((n) => n > id), BASE, TOKEN, now)
        : buyerOffers(extras, buyer.intake, BASE, TOKEN, now).find((offer) => offer.id === id)?.draft;
    if (!draft) return html("Unknown email", 404);
    return html(
      buyerEmailHtml({
        ...draft,
        to: "sample@example.com",
        name: buyer.intake.name,
        ...(id >= 300
          ? { footnoteHtml: `You are receiving this because you bought a Bloomia Protocol. <a href="#" style="color:#735563;">Unsubscribe from offers</a>` }
          : {}),
      })
    );
  }

  return html(index());
}
