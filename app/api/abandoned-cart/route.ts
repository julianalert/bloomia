import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { supabase } from "@/lib/supabase";
import { UNSUBSCRIBED } from "@/lib/leadSequence";

export const runtime = "nodejs";

const resend = new Resend(process.env.RESEND_API_KEY);

// Lead emails come from a person, and replies land in a real inbox.
const SENDER = "Carine";
const FROM = `${SENDER} from Bloomia <hello@getbloomia.com>`;
const REPLY_TO = "hello@getbloomia.com";

// ─── Symptom labels (mirrors SYMPTOMS array in assessment page) ───────────────
const SYMPTOM_LABELS: Record<string, string> = {
  hot_flashes: "hot flashes",
  night_sweats: "night sweats",
  sleep: "waking at 3am",
  weight: "belly weight that won't shift",
  brain_fog: "brain fog at work",
  mood: "irritability",
  anxiety: "anxiety",
  low_mood: "low mood",
  joint_pain: "aching joints",
  fatigue: "exhaustion",
  libido: "lost interest in intimacy",
  vaginal: "vaginal dryness",
  skin_hair: "skin and hair changes",
  palpitations: "palpitations",
  headaches: "forgetting words mid-sentence",
  bladder: "not feeling like yourself",
};

// ─── Personalized "because you reported…" blocks for the offer email ─────────
const BECAUSE_BLOCKS: Record<string, string> = {
  hot_flashes: `Because you reported <strong>hot flashes</strong> as one of your symptoms, your Protocol opens with the exact hormonal mechanism driving them at your stage — and gives you a 4-step evening protocol designed to reduce their frequency within 2 weeks.`,
  night_sweats: `Because you reported <strong>night sweats</strong>, your Protocol includes a targeted sleep temperature protocol — specific actions for the 90 minutes before bed that directly reduce the cortisol-estrogen cascade responsible for overnight waking.`,
  sleep: `Because you mentioned <strong>waking at 3am</strong>, you get a dedicated Sleep Rescue Plan built for that exact pattern — not generic sleep hygiene, but a step-by-step protocol for the specific type of fragmentation that happens in perimenopause.`,
  weight: `Because <strong>belly weight that won't shift</strong> is on your list, your Protocol explains exactly why calorie restriction and extra cardio make it worse right now — and gives you the resistance-training and eating-window strategy that actually works for your stage.`,
  brain_fog: `Because you flagged <strong>brain fog at work</strong>, your Protocol includes a cognitive support stack — specific nutrients and daily habits with the strongest research backing for estrogen-related cognitive changes.`,
  anxiety: `Because you mentioned <strong>anxiety out of nowhere</strong>, your Protocol addresses the physiological cause — declining estrogen destabilising serotonin and GABA — with both supplement and lifestyle interventions that address the root, not the symptom.`,
  fatigue: `Because <strong>exhaustion by noon</strong> is a pattern for you, your Protocol includes an energy protocol built around your hormonal rhythm — including the single dietary change that most consistently restores afternoon energy within 10–14 days.`,
};

function topSymptoms(
  symptoms: string[],
  severity: Record<string, number>,
  max = 3
): string[] {
  return [...symptoms]
    .sort((a, b) => (severity[b] ?? 1) - (severity[a] ?? 1))
    .slice(0, max);
}

// ─── Plain letter layout ──────────────────────────────────────────────────────
// These read like a note from one person: no header band, no button, short
// lines, a P.S. The preheader is the grey line shown after the subject.
const TEXT =
  "margin:0 0 16px;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.6;color:#371b2a;";
const SMALL =
  "margin:0;font-family:-apple-system,'Segoe UI',Arial,sans-serif;font-size:12px;line-height:1.6;color:#735563;";

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function p(html: string): string {
  return `<p style="${TEXT}">${html}</p>`;
}

function link(url: string, label: string): string {
  return `<a href="${url}" style="color:#a51947;">${label}</a>`;
}

function letter(preheader: string, body: string, unsubscribeUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#ffffff;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
  <div style="max-width:560px;padding:24px 20px;">
    ${body}
    <p style="${SMALL}padding-top:20px;border-top:1px solid #eadbdc;">
      Bloomia provides evidence-informed lifestyle and wellness guidance. It is not a substitute for medical advice.<br/>
      You're receiving this because you started a Protocol assessment. <a href="${unsubscribeUrl}" style="color:#735563;">Unsubscribe</a>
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

function topLabels(symptoms: string[], severity: Record<string, number>, max: number): string[] {
  return topSymptoms(symptoms, severity, symptoms.length)
    .map((v) => SYMPTOM_LABELS[v])
    .filter(Boolean)
    .slice(0, max);
}

// ─── The emails ───────────────────────────────────────────────────────────────
interface Lead {
  name: string;
  url: string; // back to their saved assessment on /order
  unsubscribeUrl: string;
  symptoms: string[];
  severity: Record<string, number>;
}

interface LeadEmail {
  subject: string;
  html: string;
}

// 1 · The personal welcome: hand back what they did, say who is writing.
function welcomeEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead.symptoms, lead.severity, 4);
  const told = labels.length
    ? `${p("You told us about:")}
    <p style="${TEXT}">${labels.map((l) => `→ ${l}`).join("<br/>")}</p>
    ${p("That is what your Protocol gets built from. It is generated once you complete the order: $27, one payment, no subscription.")}`
    : p("Your Protocol gets built from those answers. It is generated once you complete the order: $27, one payment, no subscription.");

  return {
    subject: "Your answers are saved, and who I am",
    html: letter(
      "The link picks up where you stopped.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`Your assessment is saved. Here's the link back to it:<br/>${link(lead.url, "Pick up where I stopped")}`)}
    ${p(`I'm ${SENDER}, from Bloomia. We build menopause plans around one woman's symptoms at a time, instead of handing everyone the same list of tips.`)}
    ${told}
    ${p("Over the next two weeks I'll send you a couple of short emails. You can leave any time with the link at the bottom.")}
    ${p(`Talk soon,<br/>${SENDER}`)}
    ${p("P.S. You don't need to fill anything in again. Your answers are already there.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// 2 · The confession (day 4) is not written yet: it needs a real mistake and
// what it taught you. Add a confessionEmail() here and switch on its line in
// SEQUENCE below.

// 3 · The open door: one easy question, no pitch.
function openDoorEmail(lead: Lead): LeadEmail {
  const labels = topLabels(lead.symptoms, lead.severity, 2);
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
  const labels = topLabels(lead.symptoms, lead.severity, 3);
  const because = topSymptoms(lead.symptoms, lead.severity, 3)
    .filter((v) => BECAUSE_BLOCKS[v])
    .slice(0, 2)
    .map((v) => p(BECAUSE_BLOCKS[v]))
    .join("");
  const told = labels.length
    ? ` When you filled in your assessment, you told us about ${spoken(labels)}.`
    : "";

  return {
    subject: "A menopause plan built from your answers",
    html: letter(
      "$27, one payment. Here is what's inside.",
      `
    ${p(`Hey ${lead.name},`)}
    ${p(`You've been getting my emails for about ten days.${told}`)}
    ${p("That's why I want to show you your Protocol. It is a 20+ page plan built from your answers, so you know what to do about your symptoms and in what order, instead of guessing.")}
    ${because}
    ${p("It also includes a doctor's brief you can print and take to your next appointment.")}
    ${p("$27. One payment, no subscription. If it doesn't feel written for you, email me within 30 days for a full refund.")}
    ${p(`→ ${link(lead.url, "Get my Protocol")}`)}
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
    ${p("Quick reminder: your assessment is still saved, and your Protocol is one step away.")}
    ${p(`Here's the link again: ${link(lead.url, "Get my Protocol")}`)}
    ${p("Any questions? Just reply to this email.")}
    ${p(SENDER)}
    ${p("P.S. This is the last email I'll send about it.")}
  `,
      lead.unsubscribeUrl
    ),
  };
}

// ─── Email schedule ───────────────────────────────────────────────────────────
// `day` is the day of the sequence an email goes out on. The welcome goes out
// WELCOME_DELAY_HOURS after the assessment was finished; each later email
// waits (its day − the previous email's day) after the previous one was sent.
// Ids are stored in orders.abandoned_email_sent.
const WELCOME_DELAY_HOURS = 1;

const SEQUENCE: { id: number; day: number; build: (lead: Lead) => LeadEmail }[] = [
  { id: 101, day: 0, build: welcomeEmail },
  // { id: 102, day: 4, build: confessionEmail },
  { id: 103, day: 7, build: openDoorEmail },
  { id: 104, day: 10, build: offerEmail },
  { id: 105, day: 12, build: reminderEmail },
];

// The old three-email sequence stored 1, 2 and 3. Its third email said it was
// the last, so those orders get nothing more. Orders that only got 1 or 2
// count as welcomed and continue from the open door.
const LEGACY_IDS = [1, 2, 3];
const LEGACY_FINAL_ID = 3;

// ─── Route handler ────────────────────────────────────────────────────────────
// Vercel Cron sends a GET with the Authorization header set to Bearer CRON_SECRET.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

  // Orders that finished the assessment (the email is its last screen), never
  // paid, updated at least 1h ago
  const { data: candidates, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, name, email, updated_at, abandoned_email_sent, intake_data")
    .eq("status", "incomplete")
    .not("email", "is", null)
    .lt("updated_at", oneHourAgo);

  if (error) {
    console.error("abandoned-cart: query error", error);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  if (!candidates?.length) {
    return NextResponse.json({ sent: 0 });
  }

  let sent = 0;

  for (const order of candidates) {
    const hoursSince =
      (now.getTime() - new Date(order.updated_at).getTime()) / 3_600_000;
    const alreadySent: number[] = order.abandoned_email_sent ?? [];

    if (alreadySent.includes(UNSUBSCRIBED)) continue;
    if (alreadySent.includes(LEGACY_FINAL_ID)) continue;

    const welcomed = alreadySent.some((n) => LEGACY_IDS.includes(n));
    const nextIndex = SEQUENCE.findIndex(
      (step, i) => !alreadySent.includes(step.id) && !(i === 0 && welcomed)
    );
    if (nextIndex === -1) continue; // sequence finished

    // updated_at is the time of the last send (or of the last answer saved).
    const step = SEQUENCE[nextIndex];
    const waitHours =
      nextIndex === 0
        ? WELCOME_DELAY_HOURS
        : (step.day - SEQUENCE[nextIndex - 1].day) * 24;
    if (hoursSince < waitHours) continue;

    const base = process.env.NEXT_PUBLIC_BASE_URL;
    const unsubscribeUrl = `${base}/api/unsubscribe?id=${order.id}`;
    const { subject, html } = step.build({
      name: esc(order.name ?? "there"),
      url: `${base}/order?id=${order.id}`,
      unsubscribeUrl,
      symptoms: order.intake_data?.symptoms ?? [],
      severity: order.intake_data?.severity ?? {},
    });

    try {
      const { error: sendError } = await resend.emails.send({
        from: FROM,
        replyTo: REPLY_TO,
        to: order.email,
        subject,
        html,
        headers: {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      if (sendError) throw new Error(sendError.message);

      // Stamp updated_at so the next wait counts from this send.
      await supabase
        .from("bloomia_protocol_orders")
        .update({
          abandoned_email_sent: [...alreadySent, step.id],
          updated_at: now.toISOString(),
        })
        .eq("id", order.id);
      sent++;
    } catch (err) {
      console.error(`abandoned-cart: failed to send email ${step.id} to ${order.email}`, err);
    }
  }

  return NextResponse.json({ sent });
}
