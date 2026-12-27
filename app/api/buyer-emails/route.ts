// Emails to buyers, sent by a cron every hour (vercel.json). Two kinds:
//
//   Program emails (ids 202–206): "session N is open". She bought the program, so these are
//   part of what she paid for and always go out.
//
//   Offers (ids 301–304): what she has not added yet, one at a time, days apart. These are
//   marketing: they carry an unsubscribe link and stop for anyone who has unsubscribed
//   from Bloomia's emails (lib/leadSequence.ts).
//
// Only orders delivered since this was built get any of it: the webhook stamps
// extras.delivered_at at delivery, and earlier buyers do not have it.
// What was sent is kept in extras.buyer_emails.

import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { sendBuyerEmail, type BuyerEmail } from "@/lib/buyerEmail";
import { updateExtras, type OrderExtras } from "@/lib/extras";
import { UNSUBSCRIBED } from "@/lib/leadSequence";
import { ADDONS, PROGRAMS, STARTER_SESSIONS, dollars } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DAY_MS = 86_400_000;
const daysSince = (iso: string | undefined, now: number): number =>
  iso ? (now - new Date(iso).getTime()) / DAY_MS : -1;

type Draft = Omit<BuyerEmail, "to" | "name"> & { id: number };

/** The newest session that has opened and has not been announced. Session 1 is announced at purchase. */
function sessionEmail(extras: OrderExtras, sent: number[], base: string, token: string, now: number): Draft | null {
  if (!extras.program) return null;
  const day = daysSince(extras.program_started_at, now);
  const open = PROGRAM.sessions
    .filter((s) => s.number > 1 && s.unlockDay <= day && (extras.program === "full" || s.number <= STARTER_SESSIONS))
    .filter((s) => !sent.includes(200 + s.number));
  const session = open[open.length - 1];
  if (!session) return null;
  return {
    id: 200 + session.number,
    subject: `Session ${session.number} is open: ${session.title}`,
    heading: `Session ${session.number} is open.`,
    paragraphs: [
      `“${session.title}” is ready for you. It takes about ${session.minutes} minutes to read.`,
      "If last week was rough, that is normal and it is not a reason to stop. Keep filling in your diary: the schedule is worked out from it.",
    ],
    button: { label: `Open session ${session.number}`, url: `${base}/program/${token}/session/${session.number}` },
  };
}

/** The next offer she is due, if any. `skip` lists offers that no longer apply and are marked as sent. */
function offerEmail(extras: OrderExtras, sent: number[], base: string, token: string, now: number): { draft: Draft | null; skip: number[] } {
  const day = daysSince(extras.delivered_at, now);
  const owns = (id: "partner" | "audio") => (extras.addons ?? []).includes(id);
  const url = `${base}/extras/${token}`;
  const skip: number[] = [];

  const offers: { id: number; due: boolean; applies: boolean; draft: Omit<Draft, "id"> }[] = [
    {
      id: 301,
      due: day >= 3,
      applies: !owns("partner"),
      draft: {
        subject: "The conversation you keep not having",
        heading: "You should not have to explain all of this yourself.",
        paragraphs: [
          "Most women at this stage say the same thing: the person they live with can see something is off, and has no idea what it is. Explaining it, when you are already worn out, is one job too many.",
          `So we wrote it for you. One page, addressed to them, built from what you told us: what is going on, what it is not, what helps and what to stop saying. Print it or send it. ${dollars(ADDONS.partner.cents)}, one payment.`,
        ],
        button: { label: "See the partner page", url },
      },
    },
    {
      id: 302,
      due: day >= 7,
      applies: !extras.program,
      draft: {
        subject: "If the nights are still the hardest part",
        heading: "When sleep goes, everything else gets harder.",
        paragraphs: [
          "Your Protocol gives you four steps for sleep. If you have tried them and 3am still finds you, it is not a lack of effort: broken sleep at this stage usually needs more than tips.",
          `The 8-Week Sleep Program is the full method behind those steps: six sessions, a two-minute diary each morning, and a sleep schedule worked out from your own nights. It follows CBT-I, the approach sleep guidelines recommend first for insomnia. ${dollars(PROGRAMS.full.cents)}, one payment, or the first two weeks for ${dollars(PROGRAMS.starter.cents)}.`,
        ],
        button: { label: "See the sleep program", url },
      },
    },
    {
      id: 303,
      due: day >= 14,
      applies: !owns("audio"),
      draft: {
        subject: "For the nights your mind won't stop",
        heading: "Something to listen to when you can’t switch off.",
        paragraphs: [
          "Two short audios: one for the end of the day, one for when you are awake at 3am and the thoughts start. A calm voice and slow breathing, nothing to learn and nothing to get right.",
          `They do not treat anything. They give your mind somewhere quieter to be. ${dollars(ADDONS.audio.cents)}, one payment.`,
        ],
        button: { label: "Hear what is in the pack", url },
      },
    },
    {
      id: 304,
      due: extras.program === "starter" && daysSince(extras.program_started_at, now) >= 13,
      applies: extras.program === "starter",
      draft: {
        subject: "Weeks 3 to 8 of your sleep program",
        heading: "You have done the hardest two weeks.",
        paragraphs: [
          "The fixed getting-up time and the rules for your bed are where the change starts. The next four sessions build on them: the wind-down, the 3am mind, adjusting your sleep schedule, and keeping it.",
          `They open on the same schedule and your diary carries on. ${dollars(PROGRAMS.rest.cents)}, one payment.`,
        ],
        button: { label: "Add weeks 3 to 8", url },
      },
    },
  ];

  for (const offer of offers) {
    if (sent.includes(offer.id)) continue;
    if (offer.id !== 304 && !offer.applies && offer.due) {
      skip.push(offer.id); // she already has it
      continue;
    }
    if (offer.due && offer.applies) return { draft: { id: offer.id, ...offer.draft }, skip };
  }
  return { draft: null, skip };
}

// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "";
  const { data: orders, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, name, email, access_token, abandoned_email_sent, extras")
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
    const sent = extras.buyer_emails ?? [];
    const token: string = order.access_token;
    const unsubscribed = ((order.abandoned_email_sent ?? []) as number[]).includes(UNSUBSCRIBED);

    // One email per order per run: the program comes before an offer
    let draft = sessionEmail(extras, sent, base, token, now);
    let skip: number[] = [];
    let marketing = false;
    if (!draft && extras.delivered_at && !unsubscribed) {
      // No offer in the two days after any other email from us
      const quiet = daysSince(extras.last_buyer_email_at, now);
      if (quiet < 0 || quiet >= 2) {
        ({ draft, skip } = offerEmail(extras, sent, base, token, now));
        marketing = Boolean(draft);
      }
    }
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
