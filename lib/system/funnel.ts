// Server-only: the conversion funnel, stage by stage, for the CRO agent (`funnel`).
// One row is one browser that opened the assessment (lib/system/metrics.ts); this file
// says how far each one went, screen by screen, per source and per landing page, where
// people are lost, and what buyers added to their order.
//
// Tests are left out, or they would read as real visitors: the rule is in
// lib/system/tests.ts (utm_source=test, the owner's and test inboxes, made-up
// addresses, orders "paid" $0 with a discount code, and untagged opens right next to one).
//
// No name, no address and no answer of one woman leaves this file.
import { CHECKOUT_EMAIL, SEQUENCE } from "../leadEmails";
import { ADDONS, ADDON_IDS, PROGRAMS, PROTOCOL, dollars } from "../offers";
import { SCREENS } from "../quiz";
import {
  ESTIMATE_NOTE,
  FINAL_STEP,
  answeredScreen,
  fetchPayments,
  fetchRows,
  hasEmail,
  isPaid,
  reachedStep1,
  sawScreen,
  screenLabel,
  sourceLabel,
  startedCheckout,
  stoppedAt,
  testOrderIds,
  type Row,
} from "./metrics";
import { findTests, freeOrderIds, loadTestEmails } from "./tests";

const DAY_MS = 86_400_000;

/** "12 of 40 (30%)": the count always comes first */
function share(part: number, whole: number): string {
  if (whole === 0) return `${part} of 0`;
  return `${part} of ${whole} (${Math.round((part / whole) * 100)}%)`;
}

const rate = (part: number, whole: number) => (whole === 0 ? "n/a" : `${Math.round((part / whole) * 100)}%`);

const sawOrderPage = (row: Row) => row.order_viewed || startedCheckout(row);

function coarse(rows: Row[]) {
  return {
    opens: rows.length,
    starts: rows.filter(reachedStep1).length,
    emails: rows.filter(hasEmail).length,
    orderViews: rows.filter(sawOrderPage).length,
    checkouts: rows.filter(startedCheckout).length,
    paid: rows.filter(isPaid).length,
  };
}

function groupTable(rows: Row[], pick: (row: Row) => string | null | undefined, limit: number): string[] {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = pick(row)?.trim();
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const sorted = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  if (sorted.length === 0) return ["(nothing recorded in the window)", ""];
  const out = ["| | Opens | Starts | Emails | Pay button | Paid |", "|---|---:|---:|---:|---:|---:|"];
  for (const [label, group] of sorted.slice(0, limit)) {
    const c = coarse(group);
    out.push(`| ${label} | ${c.opens} | ${c.starts} | ${c.emails} | ${c.checkouts} | ${c.paid} |`);
  }
  if (sorted.length > limit) out.push(`| (${sorted.length - limit} more, smaller) | | | | | |`);
  out.push("");
  return out;
}

/** How long a visitor stayed: minutes, or a plain "came back" when the last step is hours later */
function activeFor(openedAt: string, lastChange: string): string {
  const minutes = Math.max(0, Math.round((new Date(lastChange).getTime() - new Date(openedAt).getTime()) / 60_000));
  if (minutes <= 90) return `active for ${minutes} min`;
  const hours = minutes / 60;
  return `last step ${hours < 48 ? `${Math.round(hours)} hours` : `${Math.round(hours / 24)} days`} after opening (came back)`;
}

/** One screen of the path: who had it in front of her, and who went past it */
export interface Screen {
  label: string;
  saw: number;
  passed: number;
}

/**
 * The path screen by screen: the 13 screens of the assessment, then the order page and
 * Stripe's payment page. A visitor saw a screen when she answered the one before it, and
 * passed it when she answered it. The screen that asks which symptom is hardest is only
 * shown to a woman who picked several: one who picked a single symptom never saw it, and
 * is counted on neither side of it.
 */
export function screensOf(rows: Row[]): Screen[] {
  const screens: Screen[] = SCREENS.map((_, i) => ({
    label: screenLabel(i + 1),
    saw: rows.filter((row) => sawScreen(row, i + 1)).length,
    passed: rows.filter((row) => sawScreen(row, i + 1) && answeredScreen(row, i + 1)).length,
  }));
  const viewed = rows.filter(sawOrderPage);
  screens.push({ label: "Order page (her result, then the offer)", saw: viewed.length, passed: viewed.filter(startedCheckout).length });
  const checkouts = rows.filter(startedCheckout);
  screens.push({ label: "Payment page (Stripe's)", saw: checkouts.length, passed: checkouts.filter(isPaid).length });
  return screens;
}

// What each reminder email is, by the id kept on the order (lib/leadEmails.ts)
const REMINDER_NAMES: Record<number, string> = {
  101: "the welcome",
  112: "how she feels, then what the Protocol does with it",
  113: "what stopped you, and the whole deal",
  103: "the open door",
  104: "the offer",
  105: "the reminder, the last one",
};

function reminderLabel(id: number): string {
  if (id === CHECKOUT_EMAIL.id) return '"Did something go wrong?" (one hour after she left the payment page unpaid)';
  const index = SEQUENCE.findIndex((step) => step.id === id);
  if (index >= 0) {
    const day = SEQUENCE[index].day;
    return `Email ${index + 1} of ${SEQUENCE.length}, ${day === 0 ? "one hour after her email" : `day ${day}`}: ${REMINDER_NAMES[id] ?? "reminder"}`;
  }
  return `An email of an earlier sequence (id ${id})`;
}

export async function funnelMarkdown(days: number): Promise<string> {
  const now = new Date();
  const since = new Date(now.getTime() - days * DAY_MS);
  const before = new Date(now.getTime() - 2 * days * DAY_MS);

  const [allRows, read, testEmails] = await Promise.all([fetchRows(before), fetchPayments(before), loadTestEmails()]);

  const testIds = findTests(allRows, { emails: testEmails, freeOrders: freeOrderIds(read.payments) });
  const testOrders = testOrderIds(allRows, testIds, read, testEmails);
  const isTest = (row: Row) => testIds.has(row.id);
  const real = allRows.filter((r) => !isTest(r));
  const rows = real.filter((r) => new Date(r.created_at) >= since);
  const prev = real.filter((r) => new Date(r.created_at) < since);
  const testsInWindow = allRows.filter((r) => isTest(r) && new Date(r.created_at) >= since).length;

  const out: string[] = [];
  out.push(`# Conversion funnel, last ${days} days`);
  out.push("");
  out.push(
    `Assessments opened from ${since.toISOString().slice(0, 16).replace("T", " ")} to ${now.toISOString().slice(0, 16).replace("T", " ")} UTC, ` +
      "followed to wherever each one went (an assessment opened in the window and paid later counts as paid). " +
      `${rows.length} assessments opened by visitors. Left out: ${testsInWindow} tests (utm_source=test, the owner's or a test inbox, a made-up address, paid $0 with a discount code, or no source within 10 minutes of one of those). ` +
      "`opens --tests` lists them.",
  );
  if (read.error) {
    out.push("");
    out.push(`**Stripe could not be read (${read.error}): a $0 test order cannot be told from a sale and may be counted as paid below.**`);
  }
  if (days > 45) {
    out.push("");
    out.push(
      days > 90
        ? "**The site keeps 90 days of funnel events: nothing older than that is in this report, and there is no period before to compare with.**"
        : "**The site keeps 90 days of funnel events: the period before is cut short, so its column counts fewer days than this one.**",
    );
  }
  out.push("");
  out.push(
    `The funnel is one assessment at /assessment: ${SCREENS.length} screens, one question each, the last one her email; ` +
      `then the order page (/order: her result first, then the ${PROTOCOL.name} at ${dollars(PROTOCOL.cents)}, one payment, ` +
      `with two add-ons to tick at ${ADDON_IDS.map((id) => dollars(ADDONS[id].cents)).join(" and ")}), then Stripe's payment page, ` +
      `then the confirmation page, where the sleep program is offered (${dollars(PROGRAMS.full.cents)}, and its first two weeks at ${dollars(PROGRAMS.starter.cents)} to a woman who says no).`,
  );
  out.push("");
  out.push(
    "**Not measured here:** visitors who never open the assessment (page views of the home page or of a post, clicks on the calls to action), " +
      "what was typed, and why someone left. The funnel starts when the assessment opens. " +
      "A visitor is one browser: the same woman on a phone and then a laptop is two, unless she came back through a link of one of our emails (those are joined to her order). " +
      "A browser that blocks tracking leaves no row at all: its order still counts in `metrics` and `orders`, on the day it was paid.",
  );
  out.push("");
  if (rows.length < 30) {
    out.push(`**Small sample: ${rows.length} assessments opened. Read the counts, not the percentages; nothing here is a trend.**`);
    out.push("");
  }

  // 1. The whole funnel, against the period before
  const c = coarse(rows);
  const p = coarse(prev);
  out.push(`## The whole funnel, against the ${days} days before`);
  out.push("");
  out.push(`| Stage | Last ${days} days | Kept from the stage before | ${days} days before | Kept from the stage before |`);
  out.push("|---|---:|---:|---:|---:|");
  const line = (label: string, a: number, aFrom: number | null, b: number, bFrom: number | null) =>
    `| ${label} | ${a} | ${aFrom === null ? "" : rate(a, aFrom)} | ${b} | ${bFrom === null ? "" : rate(b, bFrom)} |`;
  out.push(line("Assessment opened", c.opens, null, p.opens, null));
  out.push(line("Started (first screen answered)", c.starts, c.opens, p.starts, p.opens));
  out.push(line("Email given (assessment finished)", c.emails, c.starts, p.emails, p.starts));
  out.push(line("Order page seen", c.orderViews, c.emails, p.orderViews, p.emails));
  out.push(line("Pay button pressed", c.checkouts, c.orderViews, p.checkouts, p.orderViews));
  out.push(line("Paid", c.paid, c.checkouts, p.paid, p.checkouts));
  out.push("");
  out.push(`Paid out of assessments opened: ${share(c.paid, c.opens)}; out of assessments started: ${share(c.paid, c.starts)}.`);
  out.push("");

  // 2. Screen by screen
  interface Leak {
    screen: string;
    lost: number;
    of: number;
  }
  const leaks: Leak[] = [];
  out.push("## The assessment, screen by screen");
  out.push("");
  out.push(
    "A visitor saw a screen when she answered the one before it, and left there when she never answered it. " +
      '"Screen 1" is seen by everyone who opened the assessment. ' +
      "Screen 2 asks which symptom is hardest and is only shown to a woman who picked several on screen 1: one who picked a single symptom goes straight to screen 3 and is not counted on screen 2 at all, " +
      "so screen 3 can be seen by more people than went past screen 2, and that is not an error. " +
      "The order page opens by itself once the email is given; the payment page is Stripe's, seen once the pay button is pressed.",
  );
  out.push("");
  if (rows.length === 0) {
    out.push("(no assessment opened in the window)");
    out.push("");
  } else {
    out.push("| Screen | Saw it | Left there | Went on | Saw it, of those who opened |");
    out.push("|---|---:|---:|---:|---:|");
    for (const screen of screensOf(rows)) {
      const lost = screen.saw - screen.passed;
      if (lost > 0) leaks.push({ screen: screen.label, lost, of: screen.saw });
      out.push(
        `| ${screen.label} | ${screen.saw} | ${screen.saw === 0 ? "" : `${lost} (${rate(lost, screen.saw)})`} | ${screen.saw === 0 ? "" : screen.passed} | ${rate(screen.saw, rows.length)} |`,
      );
    }
    out.push(`| Paid | ${c.paid} | | | ${rate(c.paid, rows.length)} |`);
    out.push("");
    const single = rows.filter((r) => r.skipped_worst && r.current_step >= 1).length;
    out.push(`${single} of the ${c.starts} who answered screen 1 picked a single symptom and were never shown screen 2.`);
    out.push("");
  }

  // 3. Where people are lost, biggest first
  out.push("## Where people are lost, biggest first");
  out.push("");
  if (leaks.length === 0) out.push("(nobody lost in the window)");
  leaks.sort((a, b) => b.lost - a.lost || a.of - b.of);
  for (const leak of leaks.slice(0, 8)) {
    out.push(`- ${leak.lost} of the ${leak.of} who saw "${leak.screen}" left there.`);
  }
  out.push("");
  out.push("Ranked by people lost, not by rate: a screen that loses 3 of 4 matters less today than one that loses 20 of 60.");
  out.push("");

  // 4. Who converts
  out.push("## By traffic source");
  out.push("");
  out.push(...groupTable(rows, sourceLabel, 12));
  out.push("## By landing page (the first page the visitor saw: the home page, a blog post, the assessment itself)");
  out.push("");
  out.push(...groupTable(rows, (r) => r.landing_page, 15));
  out.push("## By screen size (a phone is a screen up to 740 px wide)");
  out.push("");
  out.push(...groupTable(rows, (r) => (r.mobile === null ? "Not recorded" : r.mobile ? "Phone" : "Larger screen"), 3));

  // 5. After the email
  const withEmail = rows.filter(hasEmail);
  out.push("## After the email");
  out.push("");
  out.push(
    `${withEmail.length} people gave their email. ${share(withEmail.filter(sawOrderPage).length, withEmail.length)} saw the order page; ` +
      `${share(withEmail.filter(startedCheckout).length, withEmail.length)} pressed the pay button; ` +
      `${share(withEmail.filter(isPaid).length, withEmail.length)} paid. ` +
      `${withEmail.filter((r) => startedCheckout(r) && !isPaid(r)).length} reached Stripe's page and did not pay.`,
  );
  out.push("");
  out.push(
    `Everyone who gives her email and does not pay gets the reminder emails: ${SEQUENCE.length} of them, ` +
      `${SEQUENCE.map((step) => (step.day === 0 ? "one hour later" : `day ${step.day}`)).join(", ")}, until she pays or unsubscribes. ` +
      "A woman who presses pay and leaves Stripe's page also gets \"Did something go wrong?\" once, an hour later. " +
      "The weekly letter is another thing: it goes to everyone who gave her email, buyers included, and no figure of it is kept. " +
      "`emails` shows what was sent.",
  );
  out.push("");
  const ids = Array.from(new Set(withEmail.flatMap((r) => r.reminder_emails))).filter((id) => id > 0);
  const order = [...SEQUENCE.map((step) => step.id), CHECKOUT_EMAIL.id];
  ids.sort((a, b) => (order.indexOf(a) < 0 ? 99 : order.indexOf(a)) - (order.indexOf(b) < 0 ? 99 : order.indexOf(b)) || a - b);
  out.push("| Reminder email | People who received it | Paid |");
  out.push("|---|---:|---:|");
  const none = withEmail.filter((r) => !r.reminder_emails.some((id) => id > 0));
  out.push(`| None so far | ${none.length} | ${none.filter(isPaid).length} |`);
  for (const id of ids) {
    const group = withEmail.filter((r) => r.reminder_emails.includes(id));
    out.push(`| ${reminderLabel(id)} | ${group.length} | ${group.filter(isPaid).length} |`);
  }
  out.push("");
  out.push(
    `${withEmail.filter((r) => r.reminder_emails.includes(0)).length} of them unsubscribed. ` +
      '"Paid" on a line means the person paid at some point after receiving that email, not that the email caused it. A woman who received three emails is on three lines.',
  );
  out.push("");

  // 6. What buyers add
  const buyers = rows.filter(isPaid);
  const windowPayments = read.payments.filter((pay) => new Date(pay.created_at) >= since && !testOrders.has(pay.order_id));
  const firstOrders = windowPayments.filter((pay) => pay.kind === "protocol");
  const later = windowPayments.filter((pay) => pay.kind === "extra");
  const saw = (offer: "full" | "starter") => buyers.filter((r) => r.upsell.viewed.includes(offer));
  out.push("## What buyers add to their order");
  out.push("");
  out.push(
    `${buyers.length} of the visitors above paid. Two clocks: this paragraph follows those ${buyers.length}; the lines about payments count what was paid in the window, whenever the assessment was opened.`,
  );
  out.push("");
  if (read.error) {
    out.push(`Stripe could not be read, so what was ticked at checkout cannot be told from what was added later. Of the ${buyers.length} buyers: ${ADDON_IDS.map((id) => `${buyers.filter((r) => r.addons.includes(id)).length} have ${ADDONS[id].name.toLowerCase()}`).join(", ")}.`);
  } else {
    out.push(
      `Add-ons ticked on the order page, out of ${firstOrders.length} orders paid in the window: ` +
        `${ADDON_IDS.map((id) => `${ADDONS[id].name} ${share(firstOrders.filter((pay) => pay.addons.includes(id)).length, firstOrders.length)}`).join("; ")}; ` +
        `no add-on ${share(firstOrders.filter((pay) => pay.addons.length === 0).length, firstOrders.length)}.`,
    );
  }
  out.push("");
  out.push("The sleep program, offered on the confirmation page right after payment:");
  out.push("");
  out.push("| Offer | Buyers who saw it | Pressed yes | Said no |");
  out.push("|---|---:|---:|---:|");
  for (const offer of ["full", "starter"] as const) {
    const seen = saw(offer);
    out.push(
      `| ${PROGRAMS[offer].name}, ${dollars(PROGRAMS[offer].cents)}${offer === "starter" ? " (shown after a no to the full program)" : ""} | ${seen.length} | ` +
        `${seen.filter((r) => r.upsell.accepted.includes(offer)).length} | ${seen.filter((r) => r.upsell.declined.includes(offer)).length} |`,
    );
  }
  out.push("");
  out.push(
    `"Pressed yes" opens Stripe's page again: it is not yet a payment. Of the ${buyers.length} buyers, ${buyers.filter((r) => r.program === "full").length} own the whole sleep program ` +
      `and ${buyers.filter((r) => r.program === "starter").length} its first two weeks. ` +
      `Later purchases paid in the window (from the confirmation page, her extras page or an email): ${later.length}` +
      `${later.length ? `, ${dollars(later.reduce((total, pay) => total + pay.amount_cents, 0))}${read.error ? " at list prices" : ""}` : ""}.`,
  );
  if (read.error) out.push(`\nStripe could not be read: ${ESTIMATE_NOTE}.`);
  out.push("");

  // 7. The journeys themselves
  const stopped = rows.filter((r) => !isPaid(r) && reachedStep1(r)).slice(0, 25);
  out.push(`## The last ${stopped.length} journeys that started and did not pay`);
  out.push("");
  out.push('No name, no email, no answer. "Active for" is the time between opening the assessment and the last thing she did on the site.');
  out.push("");
  for (const row of stopped) {
    const parts = [
      row.created_at.slice(0, 16).replace("T", " "),
      `stopped at "${stoppedAt(row)}"`,
      `source ${sourceLabel(row)}`,
      `landing ${row.landing_page ?? "not recorded"}`,
    ];
    if (row.mobile !== null) parts.push(row.mobile ? "phone" : "larger screen");
    parts.push(activeFor(row.created_at, row.updated_at));
    const reminders = row.reminder_emails.filter((id) => id > 0).length;
    if (reminders) parts.push(`${reminders} reminder email(s)`);
    out.push(`- ${parts.join(" · ")}`);
  }
  if (stopped.length === 0) out.push("(none in the window)");

  const bounced = rows.filter((r) => !reachedStep1(r)).length;
  out.push("");
  out.push(`${share(bounced, rows.length)} opened the assessment and answered nothing: they are not listed above.`);
  out.push(`The assessment has ${FINAL_STEP} screens; a change to their order or number (lib/quiz.ts) makes the screens of before and after impossible to compare.`);

  return out.join("\n");
}
