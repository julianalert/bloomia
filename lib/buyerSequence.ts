// What a buyer is emailed after her Protocol is delivered, and when. The cron in
// app/api/buyer-emails sends what pickBuyerEmail() returns; nothing here sends or stores.
//
// Two kinds of email:
//
//   Program emails (ids 202–206): "session N is open". She bought the program, so these are
//   part of what she paid for and always go out.
//
//   Offers (ids 301–306): what she does not have yet, one product per email. Which ones she
//   gets, in what order and in what words depends on what she bought and on what she told
//   us about her nights:
//
//                          day 3        day 7          day 10              day 14
//     nights are hard      audio pack   sleep program  first two weeks     partner page
//     otherwise            partner page sleep program  first two weeks     audio pack
//
//     · an offer for something she already has is never sent
//     · the two sleep program emails are not sent to a woman who told us she sleeps well
//     · she bought the first two weeks: "weeks 3 to 8" on day 13 of her program, and once
//       more on day 17, when session 3 would have opened. These come before anything else,
//       and her day 14 offer moves to day 21 to leave them room
//     · the words change with what she owns (the audio email is not the same for a woman
//       who is in the program) and quote what she told us where it fits
//
//   Offers are marketing: at least OFFER_QUIET_DAYS after any other email from us, and none
//   at all to someone who unsubscribed.
//
// Days count from extras.delivered_at. What was sent is kept in extras.buyer_emails.

import type { BuyerEmail } from "@/lib/buyerEmail";
import type { OrderExtras } from "@/lib/extras";
import { ADDONS, PROGRAMS, STARTER_SESSIONS, dollars } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";
import type { IntakeData } from "@/types/intake";

export type Draft = Omit<BuyerEmail, "to" | "name"> & { id: number };

/** No offer in the days after any other email from us, or after she bought something */
export const OFFER_QUIET_DAYS = 2;

const DAY_MS = 86_400_000;
const daysSince = (iso: string | undefined, now: number): number => (iso ? (now - new Date(iso).getTime()) / DAY_MS : -1);

const session = (n: number) => PROGRAM.sessions.find((s) => s.number === n)!;

/** The newest session that has opened and has not been announced. Session 1 is announced at purchase. */
export function sessionEmail(extras: OrderExtras, sent: number[], base: string, token: string, now: number): Draft | null {
  if (!extras.program) return null;
  const day = daysSince(extras.program_started_at, now);
  const open = PROGRAM.sessions
    .filter((s) => s.number > 1 && s.unlockDay <= day && (extras.program === "full" || s.number <= STARTER_SESSIONS))
    .filter((s) => !sent.includes(200 + s.number));
  const next = open[open.length - 1];
  if (!next) return null;
  return {
    id: 200 + next.number,
    subject: `Session ${next.number} is open: ${next.title}`,
    heading: `Session ${next.number} is open.`,
    paragraphs: [
      `“${next.title}” is ready for you. It takes about ${next.minutes} minutes to read.`,
      "If last week was rough, that is normal and it is not a reason to stop. Keep filling in your diary: the schedule is worked out from it.",
    ],
    button: { label: `Open session ${next.number}`, url: `${base}/program/${token}/session/${next.number}` },
  };
}

// ── What she told us about her nights ──

const WAKE_PHRASES: Record<string, string> = {
  "1–2 times": "once or twice a night",
  "3–4 times": "three or four times a night",
  "More than 4": "more than four times a night",
};

interface Nights {
  /** Her nights are among the hardest parts: sleep offers come first */
  hard: boolean;
  /** She told us she sleeps well: no sleep program offer */
  fine: boolean;
  /** "three or four times a night", when she said how often she wakes */
  wake?: string;
}

function nightsOf(intake: IntakeData): Nights {
  const symptoms = intake.symptoms ?? [];
  const reported = symptoms.includes("sleep") || symptoms.includes("night_sweats");
  const worst = intake.worst_symptom === "sleep" || intake.worst_symptom === "night_sweats";
  const wakesOften = intake.wake_freq === "3–4 times" || intake.wake_freq === "More than 4";
  return {
    hard: worst || wakesOften,
    fine: intake.wake_freq === "Never / rarely" && !reported,
    wake: WAKE_PHRASES[intake.wake_freq ?? ""],
  };
}

// ── The offers ──

interface Offer {
  id: number;
  due: boolean;
  applies: boolean;
  /** Not marked as done while it does not apply: she may come to need it (a later starter buyer) */
  keep?: boolean;
  draft: Omit<Draft, "id">;
}

/** Every offer, in the order they are considered. Exported for the preview page. */
export function buyerOffers(extras: OrderExtras, intake: IntakeData, base: string, token: string, now: number): Offer[] {
  const day = daysSince(extras.delivered_at, now);
  const programDay = daysSince(extras.program_started_at, now);
  const owns = (id: "partner" | "audio") => (extras.addons ?? []).includes(id);
  const program = extras.program;
  const nights = nightsOf(intake);
  const url = `${base}/extras/${token}`;

  const partnerPrice = dollars(ADDONS.partner.cents);
  const audioPrice = dollars(ADDONS.audio.cents);

  // The page for her partner. What she already has gets a line of its own before the price.
  const alreadyHas = program
    ? "The sleep program asks things of your nights that the person beside you will notice. This page gives them the bigger picture first, so that conversation starts somewhere kinder."
    : owns("audio")
      ? "You have already added something for your own nights. This one is for the person beside you."
      : null;
  const partner: Offer["draft"] = {
    subject: "The conversation you keep not having",
    heading: "You should not have to explain all of this yourself.",
    paragraphs: [
      (intake.symptoms ?? []).includes("mood")
        ? "You told us you snap at people you love. What tends to follow is the guilt, and still no way to explain it, because you barely have the words for it yourself."
        : "Most women at this stage say the same thing: the person they live with can see something is off, and has no idea what it is. Explaining it, when you are already worn out, is one job too many.",
      ...(alreadyHas
        ? [
            "So we wrote it for you. One page, addressed to them, built from what you told us: what is going on, what it is not, what helps and what to stop saying. Print it or send it.",
            `${alreadyHas} ${partnerPrice}, one payment.`,
          ]
        : [
            `So we wrote it for you. One page, addressed to them, built from what you told us: what is going on, what it is not, what helps and what to stop saying. Print it or send it. ${partnerPrice}, one payment.`,
          ]),
    ],
    button: { label: "See the partner page", url },
  };

  // The audio pack
  const audio: Offer["draft"] = program
    ? {
        subject: "For the long nights of the program",
        heading: "Something calm for the nights that run long.",
        paragraphs: [
          "The first weeks of the sleep program ask a lot of your nights, and some of them will be long.",
          "These are two short audios for those nights: one for the end of the day, when your mind is still at full speed, and one for a night when getting up is more than you can manage. A calm voice and slow breathing, nothing to learn and nothing to get right.",
          `They are not part of the method and they do not treat anything. They give your mind somewhere quieter to be. ${audioPrice}, one payment.`,
        ],
        button: { label: "See the audio pack", url },
      }
    : {
        subject: "For the nights your mind won't stop",
        heading: "Something to listen to when you can’t switch off.",
        paragraphs: [
          ...(nights.hard && nights.wake
            ? [`You told us you wake ${nights.wake}. You know the moment: the house is quiet, you are wide awake, and the thoughts start.`]
            : []),
          "Two short audios: one for the end of the day, one for when you are awake at 3am and the thoughts start. A calm voice and slow breathing, nothing to learn and nothing to get right.",
          `They do not treat anything. They give your mind somewhere quieter to be. ${audioPrice}, one payment.`,
        ],
        button: { label: "See the audio pack", url },
      };

  // The sleep program, all eight weeks
  const method = `The 8-Week Sleep Program is the full method behind the sleep steps in your Protocol: six sessions, a two-minute diary each morning, and a sleep schedule worked out from your own nights. It follows CBT-I, the approach sleep guidelines recommend first for insomnia. ${dollars(PROGRAMS.full.cents)}, one payment.`;
  const fullProgram: Offer["draft"] = owns("audio")
    ? {
        subject: "If the nights are still the hardest part",
        heading: "The audios are for tonight. This is for the pattern.",
        paragraphs: [
          "The wind-down audios are there for the night you are in. If 3am still finds you most nights, it is not a lack of effort: broken sleep at this stage usually needs more than something to listen to.",
          method,
        ],
        button: { label: "See the sleep program", url },
      }
    : {
        subject: "If the nights are still the hardest part",
        heading: "When sleep goes, everything else gets harder.",
        paragraphs: [
          nights.wake
            ? `You told us you wake ${nights.wake}. Your Protocol gives you four steps for that. If you have tried them and 3am still finds you, it is not a lack of effort: broken sleep at this stage usually needs more than tips.`
            : "Your Protocol gives you four steps for sleep. If you have tried them and 3am still finds you, it is not a lack of effort: broken sleep at this stage usually needs more than tips.",
          method,
        ],
        button: { label: "See the sleep program", url },
      };

  // The sleep program, first two weeks: for the woman who did not take all eight
  const starter: Offer["draft"] = {
    subject: "Start with two weeks",
    heading: "You do not have to sign up for eight weeks.",
    paragraphs: [
      "Eight weeks is a lot to take on when you are already this tired. So the sleep program also comes in a smaller piece.",
      `The first two weeks are sessions 1 and 2 and the sleep diary: why you wake, the one getting-up time that anchors everything, and the rules that make your bed a place for sleep again. ${dollars(PROGRAMS.starter.cents)}, one payment.`,
      `If you want weeks 3 to 8 afterwards, they are ${dollars(PROGRAMS.rest.cents)}. If you do not, you keep what you have.`,
    ],
    // The extras page shows the two-week option only when the link asks for it
    button: { label: "Start with two weeks", url: `${url}?offer=starter` },
  };

  // Weeks 3 to 8, for a woman who bought the first two
  const restPrice = dollars(PROGRAMS.rest.cents);
  const rest: Offer["draft"] = {
    subject: "Weeks 3 to 8 of your sleep program",
    heading: "You have done the hardest two weeks.",
    paragraphs: [
      "The fixed getting-up time and the rules for your bed are where the change starts. The next four sessions build on them: the wind-down, the 3am mind, adjusting your sleep schedule, and keeping it.",
      `They open on the same schedule and your diary carries on. ${restPrice}, one payment.`,
    ],
    button: { label: "Add weeks 3 to 8", url },
  };
  const third = session(STARTER_SESSIONS + 1);
  const restAgain: Offer["draft"] = {
    subject: `Session ${third.number} is ready when you are`,
    heading: "The next session would have opened this week.",
    paragraphs: [
      `Session ${third.number}, “${third.title}”, is about the hour before bed and the heat that wakes so many women at this stage. It is kinder than the two you have done, and it opens the moment you add weeks 3 to 8.`,
      `Nothing starts over: your diary and your getting-up time carry on as they are. ${restPrice}, one payment.`,
    ],
    button: { label: "Add weeks 3 to 8", url },
  };

  const wantsSleepOffer = !program && !nights.fine;
  // The add-on that fits her best goes out on day 3; if she already has it, the other one does
  const fits = nights.hard ? "audio" : "partner";
  const first = owns(fits) ? (fits === "audio" ? "partner" : "audio") : fits;
  // A woman on the first two weeks hears about weeks 3 to 8 around day 13 to 17: the second
  // add-on waits until that is over
  const lastSlot = program === "starter" ? 21 : 14;
  const addon = (id: "partner" | "audio", id301or303: number, dueDay: number): Offer => ({
    id: id301or303,
    due: day >= dueDay,
    applies: !owns(id),
    draft: id === "partner" ? partner : audio,
  });

  return [
    { id: 304, due: program === "starter" && programDay >= 13, applies: program === "starter", keep: true, draft: rest },
    {
      id: 306,
      due: program === "starter" && programDay >= third.unlockDay + 3,
      applies: program === "starter",
      keep: true,
      draft: restAgain,
    },
    addon(first, first === "partner" ? 301 : 303, 3),
    { id: 302, due: day >= 7, applies: wantsSleepOffer, draft: fullProgram },
    { id: 305, due: day >= 10, applies: wantsSleepOffer, draft: starter },
    first === "partner" ? addon("audio", 303, lastSlot) : addon("partner", 301, lastSlot),
  ];
}

/** The next offer she is due, if any. `skip` lists offers that no longer apply and are marked as sent. */
export function offerEmail(
  extras: OrderExtras,
  intake: IntakeData,
  sent: number[],
  base: string,
  token: string,
  now: number
): { draft: Draft | null; skip: number[] } {
  const skip: number[] = [];
  for (const offer of buyerOffers(extras, intake, base, token, now)) {
    if (sent.includes(offer.id)) continue;
    if (!offer.keep && !offer.applies && offer.due) {
      skip.push(offer.id); // she already has it, or it is not for her
      continue;
    }
    if (offer.due && offer.applies) return { draft: { id: offer.id, ...offer.draft }, skip };
  }
  return { draft: null, skip };
}

export interface BuyerPick {
  draft: Draft | null;
  /** Offers to mark as done without sending */
  skip: number[];
  /** An offer: carries an unsubscribe link */
  marketing: boolean;
}

/** The one email this buyer is due right now, if any: the program comes before an offer. */
export function pickBuyerEmail(input: {
  extras: OrderExtras;
  intake: IntakeData;
  unsubscribed: boolean;
  base: string;
  token: string;
  now: number;
}): BuyerPick {
  const { extras, intake, unsubscribed, base, token, now } = input;
  const sent = extras.buyer_emails ?? [];

  const announced = sessionEmail(extras, sent, base, token, now);
  if (announced) return { draft: announced, skip: [], marketing: false };
  if (!extras.delivered_at || unsubscribed) return { draft: null, skip: [], marketing: false };

  const quiet = daysSince(extras.last_buyer_email_at, now);
  if (quiet >= 0 && quiet < OFFER_QUIET_DAYS) return { draft: null, skip: [], marketing: false };

  const { draft, skip } = offerEmail(extras, intake, sent, base, token, now);
  return { draft, skip, marketing: Boolean(draft) };
}
