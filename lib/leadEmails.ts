// The abandoned-cart emails: everyone who gave her email at the end of the assessment and
// has not paid. The cron in app/api/abandoned-cart decides who is due which one; this file
// is what they say.
//
// One sequence for all of them (ids are stored in bloomia_protocol_orders.abandoned_email_sent):
//
//   101  1 hour    welcome: your answers are saved, who is writing
//   112  day 1     how she feels first, then what the Protocol does with it
//   113  day 3     what stopped you, and the whole deal in three lines
//   103  day 7     the open door: one question, no pitch
//   104  day 10    the offer
//   105  day 12    the reminder, and the last one
//
//   111  one hour after she pressed pay and left the payment page unpaid: "did something
//        go wrong?". Sent once, whenever that happens. If it happens within the first
//        hour it takes the place of the welcome.
//
// All of them are written as a note from one person: no header band, no button, short
// lines, a P.S.

import { PROTOCOL, dollars, type AddonId } from "@/lib/offers";

// Lead emails come from a person, and replies land in a real inbox.
export const SENDER = "Carine";
export const FROM = `${SENDER} from Bloomia <hello@getbloomia.com>`;
export const REPLY_TO = "hello@getbloomia.com";

const PRICE = dollars(PROTOCOL.cents);

// ─── Her symptoms, in a sentence ──────────────────────────────────────────────
// Keys are the assessment's symptom values (SYMPTOMS in lib/quiz.ts).
const SYMPTOM_LABELS: Record<string, string> = {
  mood: "snapping at people you love",
  anxiety: "anxiety",
  brain_fog: "brain fog",
  low_mood: "feeling flat or low",
  fatigue: "exhaustion",
  sleep: "waking at 3am",
  night_sweats: "night sweats",
  hot_flashes: "hot flashes",
  weight: "belly weight that won't shift",
  palpitations: "a racing heart",
  joint_pain: "aching joints",
  libido: "lost interest in intimacy",
  vaginal: "vaginal dryness",
  skin_hair: "skin and hair changes",
};

// ─── "Because you told us about…" blocks for the offer email ─────────────────
// Each says what the Protocol really contains for that symptom (the sections listed on the
// order page) and promises no result and no timeline.
const BECAUSE_BLOCKS: Record<string, string> = {
  sleep: `Because you told us about <strong>waking at 3am</strong>, your plan explains why it happens at this stage, and gives you four sleep steps built for hormonal sleep disruption, not generic sleep advice.`,
  night_sweats: `Because you told us about <strong>night sweats</strong>, your plan explains what is behind them, and gives you four sleep steps built for nights like yours.`,
  hot_flashes: `Because you told us about <strong>hot flashes</strong>, your plan starts with what is behind them at your stage, in plain language, and shows which steps matter most for them.`,
  weight: `Because you told us about <strong>belly weight that won't shift</strong>, your plan explains why it happens now, and builds how you eat and move around it instead of handing you another diet.`,
  brain_fog: `Because you told us about <strong>brain fog</strong>, your plan explains what may be behind it at this stage, and starts with the habits that have the most research behind them: sleep, movement and food.`,
  anxiety: `Because you told us about <strong>anxiety that came out of nowhere</strong>, your plan explains how it can be tied to this stage, and what to raise with your doctor so that you are heard.`,
  fatigue: `Because you told us about <strong>exhaustion</strong>, your plan looks at your sleep first, then at how you eat and move, in the order most likely to help.`,
  mood: `Because you told us you <strong>snap at people you love</strong>, your plan explains why your fuse can shorten at this stage, in plain language, before it asks anything of you.`,
};

/** Her symptoms, the one she called hardest first, then the most severe (older assessments rated them). */
function topSymptoms(lead: Pick<Lead, "symptoms" | "severity" | "worst">, max: number): string[] {
  const rank = (v: string) => (v === lead.worst ? 99 : (lead.severity[v] ?? 1));
  return [...lead.symptoms].sort((a, b) => rank(b) - rank(a)).slice(0, max);
}

// ─── Plain letter layout ──────────────────────────────────────────────────────
// The preheader is the grey line shown after the subject.
export const TEXT =
  "margin:0 0 16px;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.6;color:#371b2a;";
const SMALL =
  "margin:0;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:1.6;color:#735563;";

export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function p(html: string): string {
  return `<p style="${TEXT}">${html}</p>`;
}

export function link(url: string, label: string): string {
  return `<a href="${url}" style="color:#a51947;">${label}</a>`;
}

/** `why` is the line that says why she is getting this email. */
export function letter(
  preheader: string,
  body: string,
  unsubscribeUrl: string,
  why = "You're receiving this because you started a Bloomia assessment."
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#ffffff;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
  <div style="max-width:560px;padding:24px 20px;">
    ${body}
    <p style="${SMALL}padding-top:20px;border-top:1px solid #eadbdc;">
      Bloomia provides evidence-informed lifestyle and wellness guidance. It is not a substitute for medical advice.<br/>
      ${why} <a href="${unsubscribeUrl}" style="color:#735563;">Unsubscribe</a>
    </p>
  </div>
</body>
</html>`;
}

/** "night sweats, waking at 3am and anxiety" */
function spoken(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function topLabels(lead: Lead, max: number): string[] {
  return topSymptoms(lead, lead.symptoms.length)
    .map((v) => SYMPTOM_LABELS[v])
    .filter(Boolean)
    .slice(0, max);
}

// ─── What an email is built from ──────────────────────────────────────────────
export interface Lead {
  /** Already escaped */
  name: string;
  /** Back to her saved assessment on /order */
  url: string;
  unsubscribeUrl: string;
  symptoms: string[];
  severity: Record<string, number>;
  /** The symptom she called hardest to live with */
  worst?: string;
  /** She pressed pay and left the payment page: the link says "finish my order" */
  reachedCheckout?: boolean;
  /** The add-ons she had ticked when she left the payment page */
  cartAddons?: AddonId[];
}

const backLabel = (lead: Lead) => (lead.reachedCheckout ? "Finish my order" : "Get my plan");

export interface LeadEmail {
  subject: string;
  html: string;
}

export interface SequenceStep {
  id: number;
  build: (lead: Lead) => LeadEmail;
}

// 1 · The personal welcome: hand back what they did, say who is writing.
function welcomeEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead, 4);
  const told = labels.length
    ? `${p("You told us about:")}
    <p style="${TEXT}">${labels.map((l) => `→ ${l}`).join("<br/>")}</p>
    ${p(`That is what your plan gets built from. It is generated once you complete the order: ${PRICE}, one payment, no subscription.`)}`
    : p(`Your plan gets built from those answers. It is generated once you complete the order: ${PRICE}, one payment, no subscription.`);

  return {
    subject: "Your answers are saved, and who I am",
    html: letter(
      "The link picks up where you stopped.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`Your assessment is saved. Here's the link back to it:<br/>${link(lead.url, "Pick up where I stopped")}`)}
    ${p(`I'm ${SENDER}, from Bloomia. We build perimenopause and menopause plans around one woman's symptoms at a time, instead of handing everyone the same list of tips.`)}
    ${told}
    ${p("Over the next two weeks I'll send you a few short emails. You can leave any time with the link at the bottom.")}
    ${p(`Talk soon,<br/>${SENDER}`)}
    ${p("P.S. You don't need to fill anything in again. Your answers are already there.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// 2 · The confession (day 4) is not written yet: it needs a real mistake and
// what it taught you. Add a confessionEmail() here and switch on its line in
// LEAD_SEQUENCE below.

// 3 · The open door: one easy question, no pitch.
function openDoorEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead, 2);
  const opener = labels.length
    ? `A week ago you told us about ${spoken(labels)}.`
    : "A week ago you filled in your assessment.";

  return {
    subject: "What are you stuck on?",
    html: letter(
      "One line is enough. I read every reply.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(opener)}
    ${p("So I'd like to ask you one thing: what is the hardest part right now?")}
    ${p("Just reply to this email. One line is enough. I read every reply.")}
    ${p(SENDER)}
    ${p("P.S. No pitch in this one. I'd just like to know.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// 4 · The offer: one product, one link.
function offerEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead, 3);
  const because = topSymptoms(lead, 3)
    .filter((v) => BECAUSE_BLOCKS[v])
    .slice(0, 2)
    .map((v) => p(BECAUSE_BLOCKS[v]))
    .join("");
  const told = labels.length ? ` When you filled in your assessment, you told us about ${spoken(labels)}.` : "";

  return {
    subject: "A plan built from your answers",
    html: letter(
      `${PRICE}, one payment. Here is what's inside.`,
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`You've been getting my emails for about ten days.${told}`)}
    ${p("That's why I want to show you your plan. It is built from your answers, so you know exactly where to start tomorrow morning: one priority, a manageable first week, and the complete six-week plan when you're ready.")}
    ${because}
    ${p("It also includes a doctor's brief you can print and take to your next appointment.")}
    ${p(`${PRICE}. One payment, no subscription. If it doesn't feel written for you, email me within 30 days for a full refund.`)}
    ${p(`→ ${link(lead.url, "Get my plan")}`)}
    ${p("Not sure if it fits? Just reply and ask me.")}
    ${p(SENDER)}
    ${p("P.S. Your answers are still saved, so there is nothing to fill in again.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// 5 · The reminder: short, and the last one.
function reminderEmail(lead: Lead): LeadEmail {
  return {
    subject: "friendly reminder",
    html: letter(
      "Your answers are still saved.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p("Quick reminder: your assessment is still saved, and your plan is one step away.")}
    ${p(`Here's the link again: ${link(lead.url, "Get my plan")}`)}
    ${p("Any questions? Just reply to this email.")}
    ${p(SENDER)}
    ${p("P.S. This is the last email I'll send about it.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// ─── She pressed pay and left ─────────────────────────────────────────────────

const IN_A_SENTENCE: Record<AddonId, string> = {
  partner: "the page for your partner",
  audio: "the wind-down audio pack",
};

/** "the page for your partner and the wind-down audio pack" */
function cartExtras(lead: Lead): string {
  return spoken((lead.cartAddons ?? []).map((id) => IN_A_SENTENCE[id]));
}

// Help, not a pitch: most payments are lost to a card, a phone call, a child. It may be
// the first email she gets from us, so it says who is writing.
function checkoutHelpEmail(lead: Lead): LeadEmail {
  const extras = cartExtras(lead);
  return {
    subject: "Did something go wrong?",
    html: letter(
      "Your answers and your order are saved.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`I'm ${SENDER}, from Bloomia. You got as far as the payment page for your plan, and then it stopped.${extras ? ` You had added ${extras} too.` : ""}`)}
    ${p(`If the page played up, or the card didn't go through, here is the way back. Everything is saved${extras ? ", what you added included" : ""}, and it takes about a minute:<br/>→ ${link(lead.url, "Finish my order")}`)}
    ${p("And if it wasn't the page, if you just weren't sure, that's fine too. Reply and tell me what held you back. One line is enough. I read every reply.")}
    ${p(SENDER)}
    ${p(`P.S. It is ${PRICE}, one payment, no subscription. If it doesn't feel written for you, email me within 30 days for a full refund.`)}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// ─── Day 1: how she feels first, then what the Protocol does about it ─────────
function understoodEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead, 3);
  const told = labels.length
    ? `When you filled in your assessment, you told us about ${spoken(labels)}.`
    : "You took the time to fill in your assessment, question by question.";

  return {
    subject: "Not feeling like yourself",
    html: letter(
      "What your plan does with what you told us.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(told)}
    ${p("A lot of women at this stage describe it the same way. Not as a list of symptoms, but as one sentence: \"I don't feel like myself anymore.\" And then, more quietly: \"and I don't know what to do about it.\"")}
    ${p("That second sentence is what your plan is for. It takes what you told us and puts it in order: what may be behind it at your stage, what to do first, and what can wait.")}
    ${p("It ends with a doctor's brief, so you don't have to find the words in a ten-minute appointment.")}
    ${p(`It is written for one woman, from her answers. Yours are still saved:<br/>→ ${link(lead.url, backLabel(lead))}`)}
    ${p(SENDER)}
    ${p("P.S. If it doesn't feel written for you, email me within 30 days and I'll refund you in full.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// ─── Day 3: name what may have stopped her, and the whole deal in three lines ──
function wholeDealEmail(lead: Lead): LeadEmail {
  return {
    subject: "What stopped you?",
    html: letter(
      "The whole deal in three lines.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`I don't know what stopped you. Maybe the timing. Maybe ${PRICE} for something you can't see yet. Maybe you have tried things before that were written for everyone, and so for no one.`)}
    ${p("So here is the whole deal:")}
    <p style="${TEXT}">→ One priority, a manageable first week, and a complete six-week plan when you're ready. Built from your own answers, a few minutes after you order<br/>→ ${PRICE}, once. No subscription<br/>→ A full refund within 30 days if it doesn't feel written for you</p>
    ${p(`→ ${link(lead.url, backLabel(lead))}`)}
    ${p("If now isn't the time, that's all right. Your answers stay saved and the link keeps working.")}
    ${p(SENDER)}
    ${p("P.S. If a question is in the way, reply to this email. I'd rather answer it than have you guess.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// ─── The schedule ─────────────────────────────────────────────────────────────
// `day` is the day of the sequence an email goes out on. The welcome goes out
// WELCOME_DELAY_HOURS after the assessment was finished; each later email
// waits (its day − the previous email's day) after the previous one was sent.
export const WELCOME_DELAY_HOURS = 1;

export const SEQUENCE: (SequenceStep & { day: number })[] = [
  { id: 101, day: 0, build: welcomeEmail },
  { id: 112, day: 1, build: understoodEmail },
  { id: 113, day: 3, build: wholeDealEmail },
  // { id: 102, day: 4, build: confessionEmail },
  { id: 103, day: 7, build: openDoorEmail },
  { id: 104, day: 10, build: offerEmail },
  { id: 105, day: 12, build: reminderEmail },
];

/**
 * "Did something go wrong?": sent once, CHECKOUT_EMAIL_DELAY_HOURS after she pressed pay and
 * left unpaid, and not if more than CHECKOUT_EMAIL_WINDOW_HOURS have passed (the question
 * makes no sense a week later).
 */
export const CHECKOUT_EMAIL: SequenceStep = { id: 111, build: checkoutHelpEmail };
export const CHECKOUT_EMAIL_DELAY_HOURS = 1;
export const CHECKOUT_EMAIL_WINDOW_HOURS = 48;

/** The sequence is not started for an order nobody has touched in this long (orders older than these emails). */
export const START_WINDOW_DAYS = 14;

// The old three-email sequence stored 1, 2 and 3. Its third email said it was
// the last, so those orders get nothing more. Orders that only got 1 or 2
// count as welcomed and continue from the open door.
export const LEGACY_IDS = [1, 2, 3];
export const LEGACY_FINAL_ID = 3;
export const AFTER_LEGACY_ID = 103;
