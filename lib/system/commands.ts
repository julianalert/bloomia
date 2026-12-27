// What the agents can ask of the system: each command of their command line
// (quizOS: scripts/sys.mjs), run on the server by /api/system/agent, where the
// database, Stripe, Resend and DataForSEO keys live. A command returns the text the agent reads.
//
// Bloomia's customers tell it about their health. No command ever prints a name, a full
// email address, or one woman's answers: `voice` shows totals only.
import { AsyncLocalStorage } from "node:async_hooks";
import { ADDONS, ADDON_IDS, PROGRAMS, PROTOCOL, dollars } from "../offers";
import { SCREENS, SYMPTOMS, type QuizOption } from "../quiz";
import {
  AGENTS,
  AGENT_SLUGS,
  ALLOWED_STATUS,
  ITEM_TYPES,
  OWNER,
  PRIORITIES,
  agentName,
  directReports,
  getAgent,
  isItemType,
  type ItemType,
} from "./agents";
import { emailsMarkdown, maskEmail, opensMarkdown } from "./activity";
import { BuildError, buildsMarkdown, markBuild, versionMarkdown } from "./builds";
import { funnelMarkdown } from "./funnel";
import { buildMeetingEmail, ownerEmail, sendMeetingEmail } from "./mail";
import {
  ESTIMATE_NOTE,
  LATE_AFTER_MS,
  fetchPayments,
  fetchRows,
  getSystemMetrics,
  isPaidStatus,
  itemName,
  owns,
  scrub,
  sourceLabel,
  testOrderIds,
  type DeliveryHealth,
  type DeliveryIssue,
  type PeriodTotals,
  type Row,
  type SourceRow,
  type SystemMetrics,
} from "./metrics";
import { plainProblems } from "./plain";
import { SeoDataError, seoMarkdown } from "./seo";
import { database } from "./site-server";
import { createItems, getItem, listItems, mergeItemData, setItemStatus, type NewItem, type SystemItem } from "./store";
import { findTests, freeOrderIds, loadTestEmails, testAddressReason } from "./tests";

/** A mistake in what the agent asked: shown to it as is, never a server fault */
export class CommandError extends Error {}

/** A file the command line writes next to the agent (the email preview) */
export interface CommandAttachment {
  filename: string;
  content: string;
}

interface Run {
  lines: string[];
  attachment?: CommandAttachment;
  /** Something the command line needs and that is not text to print */
  data?: Record<string, unknown>;
}

// One output buffer per request: a server instance can run several commands at once
const runs = new AsyncLocalStorage<Run>();

function print(text = ""): void {
  runs.getStore()?.lines.push(text);
}

const DAY_MS = 86_400_000;

// ── Small helpers ──────────────────────────────────────────────────────────

function die(message: string): never {
  throw new CommandError(message);
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

function numberFlag(args: string[], name: string, fallback: number): number {
  const raw = flag(args, name);
  const n = raw ? Number(raw) : fallback;
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const money = (cents: number) => `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
const pct = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;

function when(iso: string): string {
  return new Date(iso).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

function ago(iso: string): string {
  const hours = (Date.now() - new Date(iso).getTime()) / 3_600_000;
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min ago`;
  if (hours < 48) return `${Math.round(hours)} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

function change(now: number, before: number): string {
  if (before === 0) return now === 0 ? "same" : "up from 0";
  const delta = (now - before) / before;
  return `${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(0)}%`;
}

/** What a first order can hold, and what is sold afterwards */
const OFFERS =
  `the ${PROTOCOL.name} ${dollars(PROTOCOL.cents)}, with two add-ons to tick at checkout (${ADDON_IDS.map((id) => `${ADDONS[id].name} ${dollars(ADDONS[id].cents)}`).join(", ")}), ` +
  `then the sleep program offered after payment (${PROGRAMS.full.name} ${dollars(PROGRAMS.full.cents)}, or its first two weeks ${dollars(PROGRAMS.starter.cents)} and the rest ${dollars(PROGRAMS.rest.cents)} later)`;

// ── metrics ────────────────────────────────────────────────────────────────

function periodLine(label: string, t: PeriodTotals): string {
  return `| ${label} | ${money(t.revenueCents)} | ${t.orders} | ${t.freeOrders} | ${t.laterOrders} | ${t.opens} | ${t.starts} | ${t.emails} | ${t.checkouts} | ${pct(t.conversion)} | ${t.testOpens} |`;
}

function sourceTable(rows: SourceRow[]): string {
  if (rows.length === 0) return "(none recorded)\n";
  return (
    "| Source | Opens | Starts | Emails | Paid |\n|---|---:|---:|---:|---:|\n" +
    rows.map((r) => `| ${r.label} | ${r.opens} | ${r.starts} | ${r.emails} | ${r.paid} |`).join("\n") +
    "\n"
  );
}

function deliveryLines(health: DeliveryHealth, issues: DeliveryIssue[], stripeError: string | null): string[] {
  const out: string[] = [];
  out.push(
    "A paid order should be delivered within minutes: the Protocol is written right after payment and tried a second time if the first try fails; " +
      "after that the order is marked failed and needs a hand. " +
      `${health.paidOrders} orders were paid in the last 30 days (tests included): ${health.delivered} delivered` +
      `${health.writing ? `, ${health.writing} being written right now` : ""}.`,
  );
  if (issues.length === 0) {
    out.push(
      "No paid order is late or failed, " +
        (stripeError ? "" : "every payment Stripe took in the last 30 days is on its order, ") +
        "and no delivered order carries a note that something she paid for is missing.",
    );
  } else {
    out.push(`**${issues.length} delivery problem(s):**`);
    // No name and no address leave this file: an issue is told by its kind and the order's short id
    for (const issue of issues) {
      out.push(`- ${issue.what}: ${issue.status}, since ${when(issue.since)}, order ${issue.order}${issue.lastError ? `. Note left by the site: ${issue.lastError}` : ""}`);
    }
    out.push(
      "A paid order late by more than 15 minutes, a failed one, a payment that is not on its order: each is a customer who did not get what she paid for. " +
        "The note on a delivered order stays until it is cleared by hand, so a problem already dealt with keeps showing here for up to 30 days after the order last changed.",
    );
  }
  if (health.oldNotes) {
    out.push(`${health.oldNotes} delivered order(s) still carry the note of an earlier failure: their Protocol was written again since, there is nothing to do.`);
  }
  if (stripeError) {
    out.push(
      `**Stripe could not be read (${stripeError}): the payments could not be compared with the orders, so a payment the site never recorded would not show here.**`,
    );
  }
  return out;
}

function metricsMarkdown(m: SystemMetrics): string {
  const out: string[] = [];
  out.push("## Business figures (live)");
  out.push("");
  out.push(
    "Days are UTC. The funnel (assessments opened, started, emails given, pay button pressed) is counted on the day the assessment was opened; " +
      `orders and revenue on the day Stripe's payment page was opened (she pays within minutes of that). Every order is paid once, nothing renews: ${OFFERS}. ` +
      "A paid order is a first purchase (the Protocol and any add-on ticked with it); what a buyer adds afterwards is counted apart, as later purchases, and its money is in the revenue. " +
      "Revenue is what Stripe collected, after discount codes, before refunds. " +
      "A $0 order is the owner testing with a 100% discount code, never a sale. " +
      "Opens, starts, emails and pay-button counts are visitors only: assessments opened as a test (utm_source=test, the owner's or a test inbox, " +
      'a made-up address, a $0 order, or no source within 10 minutes of one of those) are left out and counted in "Tests left out", and their payments in "Test orders"; ' +
      "`opens --tests` lists them with the reason. " +
      "A start is the first screen answered; an email is the last screen of the assessment. " +
      `Today is a partial day (generated ${when(m.generatedAt)}).`,
  );
  if (m.stripeError) out.push(`\n**Stripe could not be read (${m.stripeError}): ${ESTIMATE_NOTE}.**`);
  out.push("");
  out.push("| Period | Revenue | Paid orders | Test orders | Later purchases | Assessments opened | Starts | Emails | Pay button | Paid orders / starts | Tests left out |");
  out.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
  const one = (label: string, d: SystemMetrics["today"]) => periodLine(label, { ...d, conversion: d.starts > 0 ? d.orders / d.starts : 0 });
  out.push(one(`Today (${m.today.date})`, m.today));
  out.push(one(`Yesterday (${m.yesterday.date})`, m.yesterday));
  out.push(periodLine("Last 7 days", m.last7));
  out.push(periodLine("7 days before", m.prev7));
  out.push(periodLine("Last 30 days", m.last30));
  out.push("");
  out.push(
    `Paid orders of the last 30 days by what was in them: ${m.plans30d.map((p) => `${p.label} ${p.orders} (${money(p.revenueCents)})`).join(", ") || "none"}. ` +
      `Later purchases: ${m.later30d.map((p) => `${p.label} ${p.orders} (${money(p.revenueCents)})`).join(", ") || "none"}.`,
  );
  out.push("");
  out.push(
    `7 days against the 7 before: revenue ${change(m.last7.revenueCents, m.prev7.revenueCents)}, ` +
      `orders ${change(m.last7.orders, m.prev7.orders)}, assessments started ${change(m.last7.starts, m.prev7.starts)}.`,
  );
  out.push("");
  out.push("### Day by day, last 14 days");
  out.push("");
  out.push("| Day | Revenue | Orders | Later purchases | Opens | Starts | Emails | Pay button | Tests left out |");
  out.push("|---|---:|---:|---:|---:|---:|---:|---:|---:|");
  for (const d of m.days.slice(-14)) {
    out.push(`| ${d.date} | ${money(d.revenueCents)} | ${d.orders} | ${d.laterOrders} | ${d.opens} | ${d.starts} | ${d.emails} | ${d.checkouts} | ${d.testOpens} |`);
  }
  out.push("");
  out.push("### The funnel step by step, assessments opened in the last 7 days");
  out.push("");
  out.push("| Step | Visitors who reached it |");
  out.push("|---|---:|");
  for (const step of m.steps7d) out.push(`| ${step.label} | ${step.count} |`);
  out.push("");
  out.push("Screen 2 is only shown to a woman who picked several symptoms on screen 1: its count can be lower than the next one. `funnel` reads each screen properly.");
  out.push("");
  out.push("### Traffic sources of assessments opened, last 7 days");
  out.push("");
  out.push(sourceTable(m.sources7d));
  out.push("### Landing pages of assessments opened, last 7 days (the first page the visitor saw: the home page, a blog post, the assessment itself)");
  out.push("");
  out.push(sourceTable(m.landingPages7d));
  out.push("### Delivery");
  out.push("");
  out.push(...deliveryLines(m.delivery, m.deliveryIssues, m.stripeError));
  out.push("");
  out.push(
    `Reminder emails, assessments opened in the last 7 days: ${m.recovery7d.emailed} people got at least one, ${m.recovery7d.paidAfterEmail} of them paid afterwards.`,
  );
  return out.join("\n");
}

// ── brief ──────────────────────────────────────────────────────────────────

function itemLine(item: SystemItem): string {
  const to = item.to_agent ? ` → ${agentName(item.to_agent)}` : "";
  const priority = item.priority !== "normal" ? ` [${item.priority}]` : "";
  return (
    `- **${item.title}**${priority} (${item.type}, ${item.status}, by ${agentName(item.agent)}${to}, ${ago(item.created_at)}, id ${item.id})` +
    (item.summary ? `\n  ${item.summary}` : "") +
    (item.owner_note ? `\n  Owner's note: ${item.owner_note}` : "")
  );
}

function section(title: string, items: SystemItem[], empty: string): string {
  return `### ${title}\n\n${items.length ? items.map(itemLine).join("\n") : empty}\n`;
}

async function brief(slug: string) {
  const agent = getAgent(slug);
  if (!agent) die(`unknown agent "${slug}". Agents: ${AGENT_SLUGS.join(", ")}`);

  const now = new Date();
  const since = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const reports = directReports(agent.slug);

  const [metrics, pending, decided, answered, ownerDirectives, myDirectives, incidents, recos, meetings, notes, mine, reportItems] =
    await Promise.all([
      getSystemMetrics(),
      listItems({ types: ["approval"], statuses: ["pending"], limit: 50 }),
      listItems({ types: ["approval"], statuses: ["approved", "rejected"], updatedSince: since(4), limit: 30 }),
      // Recommendations and incidents closed in the dashboard: the owner's note is his answer
      listItems({ types: ["recommendation", "incident"], statuses: ["done", "dismissed", "resolved"], updatedSince: since(4), limit: 30 }),
      listItems({ types: ["directive"], agent: OWNER, statuses: ["open"], limit: 30, withBody: true }),
      listItems({ types: ["directive"], to: agent.slug, statuses: ["open"], limit: 30, withBody: true }),
      listItems({ types: ["incident"], statuses: ["open"], limit: 30 }),
      listItems({ types: ["recommendation"], statuses: ["open"], limit: 30 }),
      listItems({ types: ["meeting"], limit: 2, withBody: true }),
      listItems({ types: ["note"], agent: agent.slug, statuses: ["active"], limit: 60, withBody: true }),
      listItems({ agent: agent.slug, limit: 8 }),
      Promise.all(
        reports.map((r) =>
          listItems({ agent: r.slug, types: ["report", "action", "recommendation"], since: since(r.maxSilenceHours > 48 ? 8 : 2), limit: 15, withBody: true }),
        ),
      ),
    ]);

  const out: string[] = [];
  out.push(`# Brief for ${agent.name} (${agent.slug})`);
  out.push("");
  out.push(`Now: ${when(now.toISOString())}. The owner's local time is Europe/Lisbon: ${now.toLocaleString("en-GB", { timeZone: "Europe/Lisbon", weekday: "long", hour: "2-digit", minute: "2-digit" })}.`);
  out.push(`You report to: ${agentName(agent.reportsTo)}. Your reports: ${reports.length ? reports.map((r) => r.name).join(", ") : "none"}.`);
  out.push("");
  out.push(metricsMarkdown(metrics));
  out.push("");
  out.push("## The system");
  out.push("");
  out.push(
    section(
      "Directives from the owner (open). Read every one; they outrank everything except the rules in OPERATING-SYSTEM.md",
      ownerDirectives.filter((d) => !d.to_agent || d.to_agent === agent.slug || agent.slug === "chief-of-staff"),
      "None.",
    ),
  );
  for (const d of ownerDirectives) if (d.body) out.push(`<owner-directive id="${d.id}">\n${d.body}\n</owner-directive>\n`);
  out.push(section("Directives addressed to you (open)", myDirectives.filter((d) => d.agent !== OWNER), "None."));
  for (const d of myDirectives) if (d.agent !== OWNER && d.body) out.push(`<directive id="${d.id}">\n${d.body}\n</directive>\n`);
  out.push(section("The owner's decisions of the last 4 days (act on yours: an approved item is yours to carry out or hand over, then mark done)", decided, "None."));
  out.push(
    section(
      "The owner's answers to recommendations and incidents, last 4 days (he did it, or set it aside: read his note, do not raise the same thing again)",
      // decided_at is only set when the owner closes an item himself, in the dashboard
      answered.filter((item) => item.decided_at),
      "None.",
    ),
  );
  out.push(section("Waiting for the owner (do not ask again for the same thing)", pending, "Nothing is waiting."));
  out.push(section("Open incidents", incidents, "None."));
  out.push(section("Open recommendations", recos, "None."));

  for (let i = 0; i < reports.length; i++) {
    out.push(section(`From your report ${reports[i].name}`, reportItems[i], "Nothing since the last period."));
    for (const item of reportItems[i]) {
      if (item.type === "report" && item.body) out.push(`<report id="${item.id}" from="${reports[i].slug}">\n${item.body}\n</report>\n`);
    }
  }

  out.push("### Last meetings");
  out.push("");
  if (meetings.length === 0) out.push("No meeting has been held yet.\n");
  for (const meeting of meetings) {
    out.push(`<meeting id="${meeting.id}" title="${meeting.title}" held="${when(meeting.created_at)}">\n${meeting.body ?? meeting.summary ?? ""}\n</meeting>\n`);
  }

  out.push("### Your memory (notes you wrote; archive the ones that stopped being true)");
  out.push("");
  if (notes.length === 0) out.push("No note yet.\n");
  for (const note of notes) out.push(`- **${note.title}** (id ${note.id}, ${ago(note.created_at)})${note.body ? `\n  ${note.body.replace(/\n+/g, "\n  ")}` : note.summary ? `\n  ${note.summary}` : ""}`);
  out.push("");
  out.push(section("What you wrote last", mine, "Nothing yet: this is your first run."));

  print(out.join("\n"));
}

// ── orders ─────────────────────────────────────────────────────────────────

async function orders(args: string[]) {
  const days = numberFlag(args, "days", 3);
  if (days > 365) die("orders: --days is at most 365");
  const now = Date.now();
  const since = new Date(now - days * DAY_MS);
  // The rows are read further back: an order paid today may be an assessment opened weeks ago
  const [read, rows, testEmails] = await Promise.all([fetchPayments(since), fetchRows(new Date(since.getTime() - 30 * DAY_MS)), loadTestEmails()]);
  const tests = findTests(rows, { emails: testEmails, freeOrders: freeOrderIds(read.payments) });
  const testOrders = testOrderIds(rows, tests, read, testEmails);
  const rowByOrder = new Map<string, Row>();
  for (const row of rows) for (const id of row.order_ids) if (!rowByOrder.has(id)) rowByOrder.set(id, row);

  const first = read.payments.filter((p) => p.kind === "protocol");
  const later = read.payments.filter((p) => p.kind === "extra");

  const testCount = first.filter((p) => testOrders.has(p.order_id)).length;
  print(`# Paid orders of the last ${days} day(s): ${first.length - testCount}${testCount ? `, and ${testCount} test order(s)` : ""}\n`);
  print(
    `One line per paid order, newest first, timed when Stripe's payment page was opened (she pays within minutes of that). ${OFFERS[0].toUpperCase()}${OFFERS.slice(1)}. ` +
      "No name and no full address is shown. TEST marks the owner's own orders and $0 orders: they are in no figure.\n",
  );
  if (read.error) print(`**Stripe could not be read (${read.error}): the orders below come from the database, and ${ESTIMATE_NOTE}.**\n`);
  if (first.length === 0) print("(none)");
  for (const payment of first) {
    const order = read.orders.get(payment.order_id);
    if (!order) continue;
    const row = rowByOrder.get(order.id);
    const late = now - new Date(payment.created_at).getTime() > LATE_AFTER_MS;
    const state =
      order.status === "delivered"
        ? `delivered${order.delivered_at ? ` ${when(order.delivered_at)}` : ""}`
        : order.status === "failed"
          ? "**FAILED: she paid and her Protocol could not be written: a delivery problem**"
          : order.status === "paid"
            ? late
              ? "**paid and NOT delivered: a delivery problem**"
              : "paid, the Protocol is being written"
            : late
              ? `**Stripe took the payment and the order was never marked paid (it says "${order.status}"): a delivery problem**`
              : "paid at Stripe a moment ago, not on the order yet";
    const missing = payment.addons.filter((id) => !owns(order, id));
    const parts = [
      when(payment.created_at),
      `${money(payment.amount_cents)}${read.error ? " (list price)" : ""}`,
      payment.what,
      maskEmail(order.email),
      state,
    ];
    if (missing.length && late) parts.push(`**paid and not on her order: ${missing.map(itemName).join(", ")}**`);
    if (order.program) parts.push(`has the sleep program (${order.program === "full" ? "all of it" : "the first two weeks"})`);
    if (order.error_message) parts.push(`**a note left by the site, a problem to look at: ${scrub(order.error_message)}**`);
    parts.push(`source ${row ? sourceLabel(row) : "not recorded"}`, `landing ${row?.landing_page ?? "not recorded"}`);
    if (testOrders.has(order.id)) parts.push("TEST");
    parts.push(`order ${order.id.slice(0, 8)}`);
    print(`- ${parts.join(" · ")}`);
  }

  print(`\n## Later purchases in the window: ${later.length}\n`);
  print("What a buyer added after her order: an add-on she had skipped, or the sleep program. Revenue of the same buyer, never a new order.\n");
  if (later.length === 0) print("(none)");
  for (const payment of later) {
    const order = read.orders.get(payment.order_id);
    if (!order) continue;
    const late = now - new Date(payment.created_at).getTime() > LATE_AFTER_MS;
    const parts = [
      when(payment.created_at),
      `${money(payment.amount_cents)}${read.error ? " (list price)" : ""}`,
      payment.what,
      maskEmail(order.email),
      owns(order, payment.item) ? "on her order" : late ? "**paid and NOT on her order: a delivery problem**" : "paid a moment ago, not on her order yet",
    ];
    if (testOrders.has(order.id)) parts.push("TEST");
    parts.push(`order ${order.id.slice(0, 8)}`);
    print(`- ${parts.join(" · ")}`);
  }
  print("\n`health` lists every delivery problem, whatever its age.");
}

// ── voice ──────────────────────────────────────────────────────────────────

/** Never a figure for fewer than this many women: with so few, a count describes someone */
const SMALLEST_CELL = 3;

const cell = (n: number, of: number): string => (n < SMALLEST_CELL ? "fewer than 3" : `${n} (${of ? Math.round((n / of) * 100) : 0}%)`);

interface Answers {
  paid: boolean;
  intake: Record<string, unknown>;
}

const optionsOf = (key: string): QuizOption[] => SCREENS.find((s) => s.key === key)?.options ?? [];
const optionLabel = (option: QuizOption): string => option.short ?? option.l;

function ageBand(value: unknown): string | null {
  const age = Number(value);
  if (!Number.isFinite(age) || age < 18 || age > 100) return null;
  if (age < 40) return "Under 40";
  if (age < 45) return "40 to 44";
  if (age < 50) return "45 to 49";
  if (age < 55) return "50 to 54";
  if (age < 60) return "55 to 59";
  return "60 and over";
}

/** One question as a table: each answer, counted among those who did not buy and those who bought */
function answerTable(title: string, people: Answers[], labels: string[], pick: (intake: Record<string, unknown>) => string[]): void {
  const leads = people.filter((p) => !p.paid);
  const buyers = people.filter((p) => p.paid);
  const count = (group: Answers[], label: string) => group.filter((p) => pick(p.intake).includes(label)).length;
  print(`### ${title}\n`);
  const shown = labels.filter((label) => count(leads, label) >= SMALLEST_CELL || count(buyers, label) >= SMALLEST_CELL);
  const hidden = labels.filter((label) => !shown.includes(label));
  if (shown.length) {
    print(`| | Did not buy (${leads.length}) | Bought (${buyers.length}) |`);
    print("|---|---:|---:|");
    for (const label of shown.sort((a, b) => count(people, b) - count(people, a))) {
      print(`| ${label} | ${cell(count(leads, label), leads.length)} | ${cell(count(buyers, label), buyers.length)} |`);
    }
  }
  if (hidden.length) print(`${shown.length ? "\n" : ""}Fewer than 3 women in each group: ${hidden.join(", ")}.`);
  print("");
}

async function voice(args: string[]) {
  const days = numberFlag(args, "days", 30);
  if (days > 365) die("voice: --days is at most 365");
  const now = Date.now();
  const since = new Date(now - days * DAY_MS);
  const db = database();

  type Raw = { id: string; status: string | null; email: string | null; intake_data: Record<string, unknown> | null; created_at: string };
  type Owner = { id: string; email: string | null; extras: Record<string, unknown> | null };
  const [finished, program, rows, read, testEmails] = await Promise.all([
    // Everyone who finished the assessment in the window: the email is its last screen
    db.from("bloomia_protocol_orders").select("id, status, email, intake_data, created_at").not("email", "is", null).gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(5000),
    db.from("bloomia_protocol_orders").select("id, email, extras").in("status", ["paid", "delivered", "failed"]).not("extras->>program", "is", null).limit(2000),
    fetchRows(since),
    fetchPayments(since),
    loadTestEmails(),
  ]);
  if (finished.error) die(`Supabase: ${finished.error.message}`);
  if (program.error) die(`Supabase: ${program.error.message}`);

  const tests = findTests(rows, { emails: testEmails, freeOrders: freeOrderIds(read.payments) });
  const testOrders = testOrderIds(rows, tests, read, testEmails);
  const isTest = (order: { id: string; email: string | null }) => testOrders.has(order.id) || Boolean(testAddressReason(order.email, testEmails));

  // One woman, counted once: she is her address. If she took the assessment twice, the
  // order she paid for speaks for her, else her newest.
  const byAddress = new Map<string, Raw>();
  for (const order of ((finished.data ?? []) as unknown as Raw[]).filter((o) => !isTest(o))) {
    const address = (order.email as string).trim().toLowerCase();
    const kept = byAddress.get(address);
    if (!kept || (isPaidStatus(order.status) && !isPaidStatus(kept.status))) byAddress.set(address, order);
  }
  const people: Answers[] = Array.from(byAddress.values()).map((o) => ({ paid: isPaidStatus(o.status), intake: o.intake_data ?? {} }));
  const buyers = people.filter((p) => p.paid).length;

  print(`# Voice of the customer, last ${days} days\n`);
  print(
    `${people.length} women finished the assessment and gave their email in the window: ${buyers} bought, ${people.length - buyers} did not (tests left out; a woman who took it twice is counted once). ` +
      "The assessment has no question answered in her own words: every answer is a choice. So this is what they chose, in numbers, those who did not buy beside those who bought. " +
      "Totals only: no name, no address, never one woman's answers. A count under 3 is never shown as a figure. " +
      "Percentages are of the group in the column. With fewer than about 30 women in a column, read the counts and conclude nothing.\n",
  );
  if (read.error) print(`**Stripe could not be read (${read.error}): a $0 test order cannot be told from a sale and may be counted among the buyers.**\n`);
  if (people.length < SMALLEST_CELL) {
    print(`Fewer than ${SMALLEST_CELL} women finished the assessment in the window: there is nothing to read yet, and nothing is shown.\n`);
  }

  const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
  const one = (value: unknown): string[] => (typeof value === "string" && value ? [value] : []);
  const labelled = (options: QuizOption[], values: string[]): string[] =>
    values.map((v) => options.find((o) => o.v === v)).filter((o): o is QuizOption => Boolean(o)).map(optionLabel);
  const byKey = (key: string, multi: boolean) => (intake: Record<string, unknown>) => labelled(optionsOf(key), multi ? list(intake[key]) : one(intake[key]));

  if (people.length >= SMALLEST_CELL) {
    answerTable("What has not felt like her lately (screen 1, as many as fit)", people, SYMPTOMS.map(optionLabel), (i) => labelled(SYMPTOMS, list(i.symptoms)));
    answerTable("The one that is hardest to live with (screen 2; her only one when she picked a single symptom)", people, SYMPTOMS.map(optionLabel), (i) => labelled(SYMPTOMS, one(i.worst_symptom)));
    answerTable("How long it has been going on", people, optionsOf("duration").map(optionLabel), byKey("duration", false));
    answerTable("Her periods (this is how the stage is worked out)", people, optionsOf("stage").map(optionLabel), byKey("stage", false));
    answerTable("Hormone therapy", people, optionsOf("hrt").map(optionLabel), byKey("hrt", false));
    answerTable("Conditions she ticked", people, optionsOf("conditions").map(optionLabel), byKey("conditions", true));
    answerTable("How often she wakes at night", people, optionsOf("wake_freq").map(optionLabel), byKey("wake_freq", false));
    answerTable("What she wants most (up to 3)", people, optionsOf("goals").map(optionLabel), byKey("goals", true));
    answerTable("Age", people, ["Under 40", "40 to 44", "45 to 49", "50 to 54", "55 to 59", "60 and over"], (i) => {
      const band = ageBand(i.age);
      return band ? [band] : [];
    });
  }

  // The sleep program: do its buyers use it?
  const owners = ((program.data ?? []) as unknown as Owner[]).filter((o) => !isTest(o));
  const firstDay = since.toISOString().slice(0, 10);
  const mornings = owners.map((o) => {
    const diary = o.extras?.diary;
    return diary && typeof diary === "object" ? Object.keys(diary).filter((date) => date >= firstDay).length : 0;
  });
  const answeredSafety = owners.filter((o) => o.extras?.program_screen && typeof o.extras.program_screen === "object");
  const screenedOut = answeredSafety.filter((o) => Object.values(o.extras?.program_screen as Record<string, unknown>).some((v) => v === true));
  const few = (n: number) => (n < SMALLEST_CELL ? "fewer than 3" : String(n));
  print("## Inside the sleep program\n");
  if (owners.length < SMALLEST_CELL) {
    print("Fewer than 3 women own the sleep program: too few to say anything about how it is used.\n");
  } else {
    print(
      `${owners.length} women own the sleep program (all of it or its first two weeks), whenever they bought it. ` +
        `In the last ${days} days: ${few(mornings.filter((n) => n >= 1).length)} filled in the sleep diary at least once, ${few(mornings.filter((n) => n >= 7).length)} on 7 mornings or more. ` +
        `${few(answeredSafety.length)} answered the safety questions that open session 1; ${few(screenedOut.length)} of them said yes to one and follow the gentler version without the sleep window. ` +
        `${few(owners.filter((o) => typeof o.extras?.rise_time === "string").length)} chose a getting-up time (session 2).\n`,
    );
  }

  print("## What is not measured\n");
  print(
    "Nobody is asked what she thought of her Protocol, an add-on or the sleep program: there is no rating, no review and no reply box anywhere on the site. " +
      "Whether she opened her Protocol or read a session is not recorded either. " +
      "Every email invites a reply, and replies land in the mailbox of hello@getbloomia.com, which no agent reads: only the owner knows what women write back. " +
      "What she typed (her first name, her age as a number, her email) is never shown here.",
  );
}

// ── health ─────────────────────────────────────────────────────────────────

async function health() {
  // The pages are checked by the command line, from where the agent runs: if the
  // site is down, this server is down too and could not say so.
  const m = await getSystemMetrics();
  print("## Delivery\n");
  for (const line of deliveryLines(m.delivery, m.deliveryIssues, m.stripeError)) print(line);
  print(
    `\nOrders today ${m.today.orders}, yesterday ${m.yesterday.orders}; pay button pressed today ${m.today.checkouts}, yesterday ${m.yesterday.checkouts} ` +
      "(the pay button is counted on the day the assessment was opened, the order on the day it was paid). " +
      "Pay buttons pressed with no order for a full day while traffic is normal is a payment problem until proven otherwise. " +
      "`orders` shows each payment; `emails` shows the mail log (bounces, late reminder emails).",
  );
}

// ── post / set / show / list ───────────────────────────────────────────────

interface PostInput extends Omit<NewItem, "type"> {
  type: string;
  body_file?: string;
  children?: PostInput[];
}

function validate(input: PostInput, where: string): NewItem {
  if (!input || typeof input !== "object") die(`${where}: an item is a JSON object`);
  if (!isItemType(input.type)) die(`${where}: "type" must be one of ${ITEM_TYPES.join(", ")}`);
  const type: ItemType = input.type;
  if (!AGENT_SLUGS.includes(input.agent)) die(`${where}: "agent" must be the slug of the agent writing (${AGENT_SLUGS.join(", ")})`);
  if (input.to_agent && input.to_agent !== OWNER && !AGENT_SLUGS.includes(input.to_agent)) die(`${where}: "to_agent" must be an agent slug or "owner"`);
  if (typeof input.title !== "string" || !input.title.trim()) die(`${where}: "title" is required`);
  if (input.summary != null && typeof input.summary !== "string") die(`${where}: "summary" must be text`);
  // Everything but an agent's own memory is read by the owner: it has to read like a person wrote it
  if (type !== "note") {
    const problems = plainProblems(input.title.trim(), input.summary?.trim());
    if (problems.length > 0) {
      die(
        `${where}: not posted, the owner could not read it at a glance.\n` +
          problems.map((problem) => `  - ${problem}`).join("\n") +
          '\nSay it the way you would to a friend who does not code (OPERATING-SYSTEM.md, "Write the way you would say it to him"). Do not trim words to pass: say it more simply.',
      );
    }
  } else if (input.title.length > 160) {
    die(`${where}: "title" is over 160 characters`);
  }
  if (input.priority && !(PRIORITIES as readonly string[]).includes(input.priority)) die(`${where}: "priority" must be one of ${PRIORITIES.join(", ")}`);
  if (input.status) die(`${where}: do not set "status": a new item starts with its type's default`);
  if (input.body_file) die(`${where}: "body_file" was not read: post with the command line (node scripts/sys.mjs bloomia post <file.json>), which sends the file's text`);
  if (input.body != null && typeof input.body !== "string") die(`${where}: "body" must be text (Markdown)`);
  if (type === "approval" && !input.body?.trim()) die(`${where}: an approval needs a "body": what exactly the owner says yes to, why, the expected effect, the cost and the risk`);

  return {
    type,
    agent: input.agent,
    to_agent: input.to_agent ?? (type === "approval" ? OWNER : null),
    title: input.title.trim(),
    summary: typeof input.summary === "string" ? input.summary.trim() || null : null,
    body: input.body?.trim() || null,
    data: input.data ?? null,
    priority: input.priority,
    parent_id: input.parent_id ?? null,
  };
}

async function post(parsed: unknown) {
  if (parsed == null) die("post needs the items as JSON: one item or an array");
  const inputs = (Array.isArray(parsed) ? parsed : [parsed]) as PostInput[];
  if (inputs.length === 0) die("nothing to post: the array is empty");
  if (inputs.length > 20) die("at most 20 items per post");

  // Validate everything first, so a bad child never leaves half a meeting written
  inputs.forEach((input, i) => {
    validate(input, `item ${i + 1}`);
    if (input.children != null && !Array.isArray(input.children)) die(`item ${i + 1}: "children" must be an array`);
    (input.children ?? []).forEach((child, j) => validate(child, `item ${i + 1}, child ${j + 1}`));
  });

  for (const [i, input] of Array.from(inputs.entries())) {
    const [created] = await createItems([validate(input, `item ${i + 1}`)]);
    print(`created ${created.type} ${created.id}  ${created.title}`);
    const children = (input.children ?? []).map((child, j) => ({ ...validate(child, `child ${j + 1}`), parent_id: created.id }));
    for (const child of await createItems(children)) print(`  created ${child.type} ${child.id}  ${child.title}`);
  }
}

async function set(args: string[]) {
  const [id, status] = args;
  if (!id || !status) die("usage: set <id> <status>");
  if (status === "approved" || status === "rejected") die("only the owner approves or rejects, in the dashboard");
  const item = await getItem(id);
  if (!item) die(`no item with id ${id}`);
  if (item.type === "approval" && status === "done" && item.status !== "approved") die("an approval can only be marked done once the owner has approved it");
  if (!ALLOWED_STATUS[item.type].includes(status)) die(`a ${item.type} can be: ${ALLOWED_STATUS[item.type].join(", ")}`);
  const updated = await setItemStatus(id, status);
  print(`${updated.type} ${updated.id} is now ${updated.status}  ${updated.title}`);
}

async function show(id: string | undefined) {
  if (!id) die("usage: show <id>");
  const item = await getItem(id);
  if (!item) die(`no item with id ${id}`);
  print(`# ${item.title}\n`);
  print(`${item.type} · ${item.status} · priority ${item.priority} · by ${agentName(item.agent)}${item.to_agent ? ` → ${agentName(item.to_agent)}` : ""} · ${when(item.created_at)} · id ${item.id}`);
  if (item.parent_id) print(`parent: ${item.parent_id}`);
  if (item.summary) print(`\n${item.summary}`);
  if (item.owner_note) print(`\nOwner's note (${item.decided_at ? when(item.decided_at) : "no date"}): ${item.owner_note}`);
  if (item.body) print(`\n${item.body}`);
  if (item.data) print(`\ndata: ${JSON.stringify(item.data, null, 2)}`);
  const children = await listItems({ parentId: item.id, limit: 50 });
  if (children.length) print(`\n## Attached\n\n${children.map(itemLine).join("\n")}`);
}

async function list(args: string[]) {
  const type = flag(args, "type");
  if (type && !isItemType(type)) die(`--type must be one of ${ITEM_TYPES.join(", ")}`);
  const days = flag(args, "days");
  const items = await listItems({
    types: type ? [type as ItemType] : undefined,
    agent: flag(args, "agent"),
    statuses: flag(args, "status") ? [flag(args, "status") as string] : undefined,
    since: days ? new Date(Date.now() - Number(days) * DAY_MS).toISOString() : undefined,
    limit: numberFlag(args, "limit", 40),
  });
  print(items.length ? items.map(itemLine).join("\n") : "Nothing matches.");
}

// ── mail-meeting ───────────────────────────────────────────────────────────

async function mailMeeting(args: string[]) {
  const id = args.find((a) => !a.startsWith("--"));
  if (!id) die("usage: mail-meeting <meeting-id> [--dry-run] [--force]");
  const dryRun = args.includes("--dry-run");
  const meeting = await getItem(id);
  if (!meeting) die(`no item with id ${id}`);
  if (meeting.type !== "meeting") die(`item ${id} is a ${meeting.type}: only a meeting's minutes are emailed`);
  if (meeting.agent !== "chief-of-staff") die("only the minutes written by the Chief of Staff are emailed");
  const sentAt = typeof meeting.data?.emailed_at === "string" ? meeting.data.emailed_at : null;
  if (sentAt && !dryRun && !args.includes("--force")) {
    return print(`already emailed ${when(sentAt)}: nothing sent (one email per meeting)`);
  }

  const [children, pending, incidents, metrics] = await Promise.all([
    listItems({ parentId: meeting.id, limit: 60, withBody: true }),
    listItems({ types: ["approval"], statuses: ["pending"], limit: 20 }),
    listItems({ types: ["incident"], statuses: ["open"], limit: 20 }),
    getSystemMetrics().catch(() => null),
  ]);
  // Oldest first, as they were decided
  const email = buildMeetingEmail(meeting, children.reverse(), pending.reverse(), incidents.reverse(), metrics);

  const to = await ownerEmail();
  if (dryRun) {
    const run = runs.getStore();
    if (run) run.attachment = { filename: `mail-${meeting.id}.html`, content: email.html };
    return print(`dry run, nothing sent\nsubject: ${email.subject}\nto: ${maskEmail(to)}`);
  }

  const resendId = await sendMeetingEmail(email, to);
  await mergeItemData(meeting.id, { emailed_at: new Date().toISOString(), email_id: resendId });
  print(`emailed to the owner (${maskEmail(to)}): ${email.subject}`);
}

// ── entry point ────────────────────────────────────────────────────────────

export const COMMANDS = [
  "brief",
  "metrics",
  "funnel",
  "opens",
  "emails",
  "orders",
  "voice",
  "health",
  "seo",
  "builds",
  "build-mark",
  "version",
  "post",
  "set",
  "show",
  "list",
  "mail-meeting",
  "agents",
] as const;

async function dispatch(command: string, args: string[], input: unknown): Promise<void> {
  switch (command) {
    case "brief":
      return brief(args[0] ?? "");
    case "metrics": {
      const metrics = await getSystemMetrics();
      return print(args.includes("--json") ? JSON.stringify(metrics, null, 2) : metricsMarkdown(metrics));
    }
    case "funnel": {
      const days = numberFlag(args, "days", 30);
      if (days < 1 || days > 180) die("funnel: --days must be between 1 and 180");
      return print(await funnelMarkdown(Math.round(days)));
    }
    case "opens": {
      const day = flag(args, "day");
      if (day && (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)))) die("opens: --day is a UTC day written YYYY-MM-DD");
      const days = numberFlag(args, "days", 3);
      if (days > 90) die("opens: --days is at most 90 (the site keeps 90 days; use --day for one day)");
      const only = args.includes("--tests") ? "tests" : args.includes("--visitors") ? "visitors" : undefined;
      return print(await opensMarkdown({ day, days, only }));
    }
    case "emails": {
      const days = numberFlag(args, "days", 3);
      if (days > 30) die("emails: --days is at most 30");
      return print(await emailsMarkdown(days));
    }
    case "orders":
      return orders(args);
    case "voice":
      return voice(args);
    case "health":
      return health();
    case "seo":
      // Keyword and search-result data from DataForSEO (lib/system/seo.ts). Every request is charged:
      // the daily ceiling the owner set is held there, on the site.
      try {
        return print(await seoMarkdown(args));
      } catch (err) {
        if (err instanceof SeoDataError) die(err.message);
        throw err;
      }
    case "builds":
    case "build-mark":
      // The Builder's queue (lib/system/builds.ts): the site changes the owner said yes to. Any agent
      // reads it; only the Builder marks what it built, declined or could not build.
      try {
        return print(command === "builds" ? await buildsMarkdown() : await markBuild(args));
      } catch (err) {
        if (err instanceof BuildError) die(`${command}: ${err.message}`);
        throw err;
      }
    case "version":
      return print(versionMarkdown());
    case "post":
      return post(input);
    case "set":
      return set(args);
    case "show":
      return show(args[0]);
    case "list":
      return list(args);
    case "mail-meeting":
      return mailMeeting(args);
    case "agents":
      return print(AGENTS.map((a) => `${a.slug}: ${a.name}, reports to ${agentName(a.reportsTo)}`).join("\n"));
    default:
      // The shared kit carries two more desks. Bloomia has neither agent, so neither is wired.
      if (command === "links" || command.startsWith("links-")) die(`${command}: Bloomia has no Link Builder yet: nothing is wired and its tables do not exist. Only the owner can add that agent.`);
      if (command === "shorts" || command.startsWith("shorts-")) die(`${command}: Bloomia has no Short Form Producer yet: nothing is wired and its tables do not exist. Only the owner can add that agent.`);
      die(`unknown command "${command}". Commands: ${COMMANDS.join(", ")}`);
  }
}

/** Run one command and return what it printed. Throws CommandError on a bad request. */
export async function runCommand(
  command: string,
  args: string[] = [],
  input?: unknown,
): Promise<{ output: string; attachment?: CommandAttachment; data?: Record<string, unknown> }> {
  const run: Run = { lines: [] };
  await runs.run(run, () => dispatch(command, args, input));
  return { output: run.lines.join("\n"), attachment: run.attachment, data: run.data };
}
