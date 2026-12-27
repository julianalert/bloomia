// Server-only: what happened, row by row, for the agents (`opens` and `emails`).
// The other commands count; these two show the rows themselves, so an agent can explain
// a spike or a missing email without asking the owner.
// No name and no full email address ever leaves this file.
import {
  AFTER_LEGACY_ID,
  CHECKOUT_EMAIL,
  CHECKOUT_EMAIL_DELAY_HOURS,
  CHECKOUT_EMAIL_WINDOW_HOURS,
  LEGACY_FINAL_ID,
  LEGACY_IDS,
  SEQUENCE,
  START_WINDOW_DAYS,
  WELCOME_DELAY_HOURS,
} from "../leadEmails";
import { UNSUBSCRIBED } from "../leadSequence";
import { SITE } from "./site-config";
import { database } from "./site-server";
import { fetchPayments, fetchRows, sourceLabel, stoppedAt } from "./metrics";
import { findTests, freeOrderIds, isReservedAddress, loadTestEmails } from "./tests";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export function maskEmail(email: string | null | undefined): string {
  if (!email) return "no email";
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain ?? "?"}`;
}

const minute = (iso: string | Date) => new Date(iso).toISOString().slice(0, 16).replace("T", " ");

// ── opens ──────────────────────────────────────────────────────────────────

export interface OpensOptions {
  /** A single UTC day, YYYY-MM-DD; wins over `days` */
  day?: string;
  days: number;
  only?: "tests" | "visitors";
}

const MAX_OPEN_ROWS = 500;

export async function opensMarkdown(options: OpensOptions): Promise<string> {
  const now = new Date();
  const from = options.day ? new Date(`${options.day}T00:00:00Z`) : new Date(now.getTime() - options.days * DAY_MS);
  const to = options.day ? new Date(from.getTime() + DAY_MS) : now;

  // Read a little wider than the window: an assessment opened at 00:03 may sit next to a test of 23:58
  const MARGIN_MS = 15 * 60 * 1000;
  const wide = new Date(from.getTime() - MARGIN_MS);
  const [read, payments, testEmails] = await Promise.all([fetchRows(wide), fetchPayments(wide), loadTestEmails()]);

  const reasons = findTests(read, { emails: testEmails, freeOrders: freeOrderIds(payments.payments) });
  // fetchRows gives the newest first: the list below reads oldest first
  const rows = read.filter((row) => new Date(row.created_at) >= from && new Date(row.created_at) < to).reverse();
  const tests = rows.filter((row) => reasons.has(row.id));
  const wanted = rows.filter((row) => {
    const isTest = reasons.has(row.id);
    return options.only === "tests" ? isTest : options.only === "visitors" ? !isTest : true;
  });
  const shown = wanted.slice(0, MAX_OPEN_ROWS);

  const window = options.day ? `on ${options.day} (UTC)` : `from ${minute(from)} to ${minute(to)} UTC`;
  const out: string[] = [];
  out.push(`# Assessments opened ${window}`);
  out.push("");
  out.push(
    `${rows.length} assessments opened: ${rows.length - tests.length} by visitors, ${tests.length} tests. ` +
      'One line per browser, oldest first, times in UTC. An assessment is "opened" as soon as its first screen loads, before any answer. ' +
      "A browser is counted once, the first time it opened the assessment in the period read; the site keeps 90 days of these events. " +
      "Crawlers, link previews and browsers driven by a program never get this far: the site drops them before they are recorded.",
  );
  out.push("");
  out.push(
    "A line marked TEST is left out of `metrics` and `funnel`, and says why: opened with utm_source=test, the email is " +
      "the owner's or a test inbox, the email is a made-up address (example.com), paid $0 with a discount code, " +
      "or no source, no referrer and no email within 10 minutes of one of those (someone testing reopens the assessment many times). " +
      "That last rule is a guess, a careful one: if a TEST line of that kind looks like a real visitor to you, say so in your report.",
  );
  if (payments.error) {
    out.push("");
    out.push(`**Stripe could not be read (${payments.error}): a $0 test order may show as a visitor who paid.**`);
  }
  if (wanted.length > MAX_OPEN_ROWS) {
    out.push("");
    out.push(`**Only the first ${MAX_OPEN_ROWS} lines of the window are shown: use --day for one day at a time.**`);
  }
  out.push("");

  if (shown.length === 0) out.push("(none)");
  for (const row of shown) {
    const reason = reasons.get(row.id);
    const parts = [
      minute(row.created_at),
      `stopped at "${stoppedAt(row)}"`,
      maskEmail(row.email),
      `source ${sourceLabel(row)}`,
      `landing ${row.landing_page ?? "not recorded"}`,
    ];
    if (row.mobile !== null) parts.push(row.mobile ? "phone" : "larger screen");
    if (reason) parts.push(`TEST (${reason})`);
    parts.push(`visitor ${row.id.slice(0, 8)}`);
    out.push(`- ${parts.join(" · ")}`);
  }

  return out.join("\n");
}

// ── emails ─────────────────────────────────────────────────────────────────

interface SentEmail {
  id: string;
  to: string[];
  from?: string;
  subject: string;
  created_at: string;
  last_event: string | null;
}

// Resend writes "2026-12-16 22:48:34.555000+00": make it a date JavaScript reads
function resendDate(value: string): Date {
  return new Date(value.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00"));
}

const MAX_LOG_PAGES = 20;

/**
 * The emails Resend accepted since `since` that left from this site's domain, newest
 * first. The Resend account may send for other sites: their mail is read past and never
 * shown. A send Resend refused is not in its log.
 *
 * Reading the log needs a key with "Full access": a "Sending access" key is refused
 * (401 restricted_api_key). So the log may have its own variable, RESEND_LOG_API_KEY,
 * used for nothing else; without it the sending key is tried.
 */
async function fetchSentEmails(since: Date): Promise<{ emails: SentEmail[]; error: string | null; truncated: boolean }> {
  const key = process.env.RESEND_LOG_API_KEY || process.env.RESEND_API_KEY;
  if (!key) return { emails: [], error: "RESEND_API_KEY is not set", truncated: false };
  const ours = (email: SentEmail) => (email.from ?? "").toLowerCase().includes(`@${SITE.domain}`);
  const emails: SentEmail[] = [];
  let after: string | null = null;
  try {
    for (let page = 0; page < MAX_LOG_PAGES; page++) {
      const url = new URL("https://api.resend.com/emails");
      url.searchParams.set("limit", "100");
      if (after) url.searchParams.set("after", after);
      let response = await fetch(url, { headers: { authorization: `Bearer ${key}` }, cache: "no-store" });
      // Resend takes two requests a second: wait once and ask again
      if (response.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 1100));
        response = await fetch(url, { headers: { authorization: `Bearer ${key}` }, cache: "no-store" });
      }
      const body = (await response.json().catch(() => null)) as { data?: SentEmail[]; has_more?: boolean; message?: string } | null;
      if (!response.ok || !body?.data) {
        const why = body?.message ?? `Resend answered ${response.status}`;
        const restricted = response.status === 401 || /restricted/i.test(why);
        return {
          emails,
          error: restricted
            ? `${why.replace(/[.\s]+$/, "")}. The site's key can only send, so what was sent, bounced or failed cannot be shown. Only the owner can fix it: a Resend API key with "Full access", set on the site as RESEND_LOG_API_KEY`
            : why,
          truncated: false,
        };
      }
      for (const email of body.data) {
        if (resendDate(email.created_at) < since) return { emails, error: null, truncated: false };
        if (ours(email)) emails.push(email);
      }
      if (!body.has_more || body.data.length === 0) return { emails, error: null, truncated: false };
      after = body.data[body.data.length - 1].id;
    }
    return { emails, error: null, truncated: true };
  } catch (err) {
    return { emails, error: err instanceof Error ? err.message : "Resend request failed", truncated: false };
  }
}

interface LeadRow {
  id: string;
  email: string;
  status: string;
  created_at: string;
  updated_at: string;
  abandoned_email_sent: number[] | null;
}

/**
 * The reminder email a lead is waiting for, and when it is due. The same decision as the
 * job that sends them (app/api/abandoned-cart/route.ts, nextStep): keep the two in step.
 * Every wait counts from the order's last change.
 */
function nextReminder(pending: boolean, sent: number[], updatedAt: Date, now: Date): { id: number; dueAt: Date } | null {
  if (sent.includes(LEGACY_FINAL_ID)) return null;
  const hoursSince = (now.getTime() - updatedAt.getTime()) / HOUR_MS;
  const after = (hours: number) => new Date(updatedAt.getTime() + hours * HOUR_MS);

  if (pending && !sent.includes(CHECKOUT_EMAIL.id) && hoursSince <= CHECKOUT_EMAIL_WINDOW_HOURS) {
    return { id: CHECKOUT_EMAIL.id, dueAt: after(CHECKOUT_EMAIL_DELAY_HOURS) };
  }

  let last = -1;
  SEQUENCE.forEach((step, i) => {
    if (sent.includes(step.id)) last = i;
  });
  if (last === -1 && sent.includes(CHECKOUT_EMAIL.id)) last = 0;
  if (sent.some((n) => LEGACY_IDS.includes(n))) {
    last = Math.max(last, SEQUENCE.findIndex((step) => step.id === AFTER_LEGACY_ID) - 1);
  }

  const next = SEQUENCE[last + 1];
  if (!next) return null;
  if (last === -1) return hoursSince > START_WINDOW_DAYS * 24 ? null : { id: next.id, dueAt: after(WELCOME_DELAY_HOURS) };
  return { id: next.id, dueAt: after((next.day - SEQUENCE[last].day) * 24) };
}

function reminderName(id: number): string {
  if (id === CHECKOUT_EMAIL.id) return '"Did something go wrong?"';
  const index = SEQUENCE.findIndex((step) => step.id === id);
  return index >= 0 ? `reminder ${index + 1} of ${SEQUENCE.length}` : `email ${id}`;
}

// The job runs every 15 minutes: an email still not sent this long after it was due is stuck
const LATE_AFTER_MS = 45 * 60 * 1000;
// The table of sent emails stops here; the counts above it cover everything
const MAX_EMAIL_LINES = 150;
const MAX_QUEUE_LINES = 150;

/** Leads still inside the reminder emails: an email given, not paid, changed in the last 30 days */
async function fetchLeads(now: Date): Promise<{ leads: LeadRow[]; error: string | null }> {
  const db = database();
  const { data, error } = await db
    .from("bloomia_protocol_orders")
    .select("id, email, status, created_at, updated_at, abandoned_email_sent")
    .in("status", ["incomplete", "pending"])
    .not("email", "is", null)
    .gte("updated_at", new Date(now.getTime() - 30 * DAY_MS).toISOString())
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) return { leads: [], error: error.message };
  const candidates = (data ?? []) as unknown as LeadRow[];

  // As the job does: a buyer gets no reminder for an older unpaid order, and an address
  // with several unpaid orders gets them for the newest only.
  const addresses = Array.from(new Set(candidates.flatMap((c) => [c.email, c.email.toLowerCase()])));
  const buyers = new Set<string>();
  for (let i = 0; i < addresses.length; i += 100) {
    const { data: bought, error: boughtError } = await db
      .from("bloomia_protocol_orders")
      .select("email")
      .in("status", ["paid", "delivered", "failed"])
      .in("email", addresses.slice(i, i + 100));
    if (boughtError) return { leads: [], error: boughtError.message };
    for (const row of (bought ?? []) as { email: string | null }[]) if (row.email) buyers.add(row.email.toLowerCase());
  }
  const seen = new Set<string>();
  const leads = candidates.filter((lead) => {
    const address = lead.email.toLowerCase();
    if (buyers.has(address) || seen.has(address)) return false;
    seen.add(address);
    return true;
  });
  return { leads, error: null };
}

export async function emailsMarkdown(days: number): Promise<string> {
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY_MS);

  const [sent, testEmails, queue] = await Promise.all([fetchSentEmails(since), loadTestEmails(), fetchLeads(now)]);

  const isTestAddress = (email: string) => testEmails.has(email.trim().toLowerCase()) || isReservedAddress(email);
  const out: string[] = [];
  out.push(`# Emails, last ${days} day(s)`);
  out.push("");
  out.push(
    `Read from Resend, the service that sends every Bloomia email, from ${minute(since)} to ${minute(now)} UTC: only the mail that left from ${SITE.domain}. ` +
      "Five kinds of email leave the site: the Protocol's delivery email right after payment, the confirmation of something bought later (an add-on, the sleep program), " +
      "the reminder emails to a woman who gave her email and did not pay, the emails to buyers (a new session of the sleep program is open, an offer for what she does not have), " +
      "and the weekly letter to everyone who gave her email. The minutes of a leadership meeting, sent to the owner, are in this log too. " +
      "A send that Resend refused outright (a malformed or made-up address) never enters this log. " +
      "Replies land in the mailbox of hello@getbloomia.com, which no agent reads.",
  );
  out.push("");

  if (sent.error) {
    out.push(`**Resend's log could not be read (${sent.error}).**`);
    out.push("");
  }
  const byEvent = new Map<string, number>();
  for (const email of sent.emails) {
    const event = email.last_event ?? "unknown";
    byEvent.set(event, (byEvent.get(event) ?? 0) + 1);
  }
  // A log that could not be read says nothing: "0 emails sent" would be a false figure
  if (!sent.error || sent.emails.length) {
    out.push(
      `${sent.emails.length} emails sent${sent.error ? " before the log stopped answering" : ""}${sent.truncated ? ` (the log was cut after ${MAX_LOG_PAGES * 100} emails of the whole account: shorten --days)` : ""}. ` +
        (sent.emails.length
          ? `By last event: ${Array.from(byEvent.entries()).sort((a, b) => b[1] - a[1]).map(([event, n]) => `${event} ${n}`).join(", ")}. `
          : "") +
        '"delivered" means the recipient\'s mail server accepted it; "bounced", "complained" and "failed" are the ones to report.',
    );
    out.push("");
  }
  if (sent.emails.length) {
    // Problems first, so they are never cut off by the limit
    const problem = (email: SentEmail) => (["bounced", "complained", "failed"].includes(email.last_event ?? "") ? 0 : 1);
    const listed = [...sent.emails].sort((a, b) => problem(a) - problem(b)).slice(0, MAX_EMAIL_LINES);
    out.push("| Sent (UTC) | To | Last event | Subject |");
    out.push("|---|---|---|---|");
    for (const email of listed) {
      const to = email.to.map((address) => `${maskEmail(address)}${isTestAddress(address) ? " (test)" : ""}`).join(", ");
      out.push(`| ${minute(resendDate(email.created_at))} | ${to} | ${email.last_event ?? "unknown"} | ${email.subject.replace(/\|/g, "/").slice(0, 90)} |`);
    }
    if (sent.emails.length > listed.length) out.push(`| (${sent.emails.length - listed.length} more, not listed: bounces, complaints and failures are all above) | | | |`);
    out.push("");
  }

  // The reminder emails
  out.push("## Reminder emails: who is waiting for which");
  out.push("");
  out.push(
    `A woman who gave her email and has not paid gets ${SEQUENCE.length} emails: ` +
      `${SEQUENCE.map((step) => (step.day === 0 ? `${WELCOME_DELAY_HOURS} hour later` : `day ${step.day}`)).join(", ")}; ` +
      `one who pressed pay and left Stripe's page also gets "Did something go wrong?" once, ${CHECKOUT_EMAIL_DELAY_HOURS} hour later. ` +
      "They stop when she pays or unsubscribes. A job sends what is due every 15 minutes, and each wait counts from the last change of her order " +
      "(her last answer, the pay button, or the last email sent). Each line is one person still in the sequence.",
  );
  out.push("");
  if (queue.error) out.push(`**The queue could not be read (Supabase: ${queue.error}).**`);
  let late = 0;
  let waiting = 0;
  let finished = 0;
  let unsubscribed = 0;
  const lines: string[] = [];
  for (const lead of queue.leads) {
    const already = lead.abandoned_email_sent ?? [];
    if (already.includes(UNSUBSCRIBED)) {
      unsubscribed += 1;
      continue;
    }
    const next = nextReminder(lead.status === "pending", already, new Date(lead.updated_at), now);
    if (!next) {
      finished += 1;
      continue;
    }
    waiting += 1;
    const overdue = now.getTime() - next.dueAt.getTime();
    const isLate = overdue > LATE_AFTER_MS;
    if (isLate) late += 1;
    const state =
      overdue < 0
        ? `${reminderName(next.id)} due ${minute(next.dueAt)}`
        : isLate
          ? `**LATE: ${reminderName(next.id)} was due ${minute(next.dueAt)} and has not gone out**`
          : `${reminderName(next.id)} due now (${minute(next.dueAt)}), the next run sends it`;
    const line =
      `- email given ${minute(lead.created_at)} · ${maskEmail(lead.email)}${isTestAddress(lead.email) ? " (test)" : ""} · ` +
      `${lead.status === "pending" ? "pressed pay, did not pay" : "did not press pay"} · ${state} · order ${lead.id.slice(0, 8)}`;
    // Late lines first, so the limit never hides one
    if (isLate) lines.unshift(line);
    else lines.push(line);
  }
  out.push(...lines.slice(0, MAX_QUEUE_LINES));
  if (lines.length > MAX_QUEUE_LINES) out.push(`- (${lines.length - MAX_QUEUE_LINES} more waiting, not listed: every late one is above)`);
  if (waiting === 0 && !queue.error) out.push("(nobody is waiting for a reminder email)");
  out.push("");
  out.push(
    `${waiting} waiting, ${finished} have had every email or came too late to start (more than ${START_WINDOW_DAYS} days), ${unsubscribed} unsubscribed, among the leads of the last 30 days. ` +
      (late === 0
        ? "Nothing is late."
        : `**${late} email(s) late.** A late line that says "pressed pay" may be the job waiting for Stripe: it sends nothing to her until Stripe says she did not pay. One late line is that address; every line late at once is the job or Resend: an incident.`),
  );
  out.push("");
  out.push(
    "The site keeps no list of addresses it gave up on: an email that Resend refuses is tried again at every run, and shows above as late. " +
      "The emails to buyers and the weekly letter have no queue to read: what was sent is in the log above, by its subject; " +
      "the weekly letter is sent once a day to whoever is due that day and keeps no record.",
  );

  return out.join("\n");
}
