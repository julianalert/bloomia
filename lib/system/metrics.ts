// Server-only: the live business figures behind the owner's dashboard (quizOS) and the
// agents' brief. Uses the service-role Supabase client and the Stripe secret key.
//
// One "row" is one browser that opened the assessment. It is put together from two tables:
//   - bloomia_funnel_events: one line per thing that browser did (opened the assessment,
//     answered a screen, gave her email, saw the order page, pressed pay, saw the sleep
//     program offer), with where she came from on the line that opened the assessment;
//   - bloomia_protocol_orders: the order her answers were saved in, from the first answer
//     on: how far she went, her email, whether she paid and whether her Protocol was delivered.
// Funnel events are kept 90 days (/api/cleanup-events), so no row is older than that.
//
// No amount is stored in the database. Money is read from Stripe: the paid Checkout
// Sessions whose metadata.order_id is one of our orders (the Stripe account may serve
// other apps). An order is a first purchase (metadata.kind "protocol": the Protocol and
// any add-on ticked at checkout). What a buyer adds afterwards (kind "extra": an add-on,
// the sleep program) is revenue of the same buyer and is counted apart, as later purchases.
// When Stripe cannot be read, payments are worked out from the orders at list prices
// (lib/offers.ts) and every output says so.
//
// Two clocks, on purpose:
//   - the funnel (opens, starts, emails, checkouts) is counted on the day the assessment
//     was opened;
//   - orders and revenue are counted on the day the money came in, so an assessment opened
//     on Monday and paid on Wednesday after a reminder email is Wednesday's revenue.
// All days are UTC days.
//
// Tests are not visitors (lib/system/tests.ts): an assessment opened by the owner or with
// utm_source=test is left out of the funnel and counted apart, as testOpens.
//
// Health data is sensitive: nothing here reads a name, and her answers are never read
// (lib/system/commands.ts, `voice`, counts them and shows totals only).
import { ADDONS, PROGRAMS, PROTOCOL, dollars, isAddonId, isProgramId, type AddonId } from "../offers";
import { SCREENS, stepOf } from "../quiz";
import { stripe } from "../stripe";
import { database } from "./site-server";
import { findTests, freeOrderIds, loadTestEmails, testAddressReason } from "./tests";

const DAY_MS = 86_400_000;
export const METRIC_DAYS = 30;

const ORDERS = "bloomia_protocol_orders";
const EVENTS = "bloomia_funnel_events";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The last screen of the assessment: the one that asks for her email */
export const FINAL_STEP = SCREENS.length;
/** "Which one is hardest to live with?": only shown to a woman who picked several symptoms */
const WORST_STEP = stepOf("worst_symptom");

// ── Orders ─────────────────────────────────────────────────────────────────

/** What the figures need of an order. Never her name, her answers or her private link. */
export interface OrderRow {
  id: string;
  created_at: string;
  updated_at: string;
  /** incomplete → pending (pay button pressed) → paid → delivered, or failed */
  status: string;
  current_step: number;
  email: string | null;
  stripe_session_id: string | null;
  error_message: string | null;
  /** Ids of the reminder emails already sent (lib/leadEmails.ts); 0 means she unsubscribed */
  reminder_emails: number[];
  addons: AddonId[];
  program: "full" | "starter" | null;
  program_started_at: string | null;
  delivered_at: string | null;
}

const ORDER_COLUMNS = "id, created_at, updated_at, status, current_step, email, stripe_session_id, error_message, abandoned_email_sent, extras";

type RawOrder = {
  id: string;
  created_at: string;
  updated_at: string;
  status: string | null;
  current_step: number | null;
  email: string | null;
  stripe_session_id: string | null;
  error_message: string | null;
  abandoned_email_sent: number[] | null;
  extras: Record<string, unknown> | null;
};

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

function toOrder(raw: RawOrder): OrderRow {
  const extras = raw.extras ?? {};
  return {
    id: raw.id,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
    status: raw.status ?? "incomplete",
    current_step: raw.current_step ?? 0,
    email: raw.email,
    stripe_session_id: raw.stripe_session_id,
    error_message: raw.error_message,
    reminder_emails: Array.isArray(raw.abandoned_email_sent) ? raw.abandoned_email_sent : [],
    addons: Array.isArray(extras.addons) ? extras.addons.filter(isAddonId) : [],
    program: extras.program === "full" || extras.program === "starter" ? extras.program : null,
    program_started_at: text(extras.program_started_at),
    delivered_at: text(extras.delivered_at),
  };
}

const PAID_STATUSES = ["paid", "delivered", "failed"];

/** She paid: her Protocol is being written (paid), is hers (delivered), or could not be written (failed) */
export const isPaidStatus = (status: string | null | undefined): boolean => PAID_STATUSES.includes(status ?? "");

type Paged<T> = { data: T[] | null; error: { message: string; code?: string } | null };

async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<Paged<T>>, max = 60_000): Promise<T[]> {
  const SIZE = 1000;
  const rows: T[] = [];
  for (let from = 0; from < max; from += SIZE) {
    const { data, error } = await page(from, from + SIZE - 1);
    if (error) throw new Error(`Supabase: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < SIZE) break;
  }
  return rows;
}

function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

export async function fetchOrders(ids: string[]): Promise<Map<string, OrderRow>> {
  const found = new Map<string, OrderRow>();
  const db = database();
  const wanted = Array.from(new Set(ids.filter((id) => UUID.test(id))));
  for (const part of chunks(wanted, 150)) {
    const { data, error } = await db.from(ORDERS).select(ORDER_COLUMNS).in("id", part);
    if (error) throw new Error(`Supabase: ${error.message}`);
    for (const raw of (data ?? []) as unknown as RawOrder[]) found.set(raw.id, toOrder(raw));
  }
  return found;
}

/** Orders by status, newest change first. `changedSince` keeps only those touched since then. */
export async function fetchOrdersByStatus(statuses: string[], changedSince: Date | null, limit = 2000): Promise<OrderRow[]> {
  const db = database();
  const raws = await fetchAll<RawOrder>((from, to) => {
    let query = db.from(ORDERS).select(ORDER_COLUMNS).in("status", statuses);
    if (changedSince) query = query.gte("updated_at", changedSince.toISOString());
    return query.order("updated_at", { ascending: false }).range(from, to) as unknown as PromiseLike<Paged<RawOrder>>;
  }, limit);
  return raws.map(toOrder);
}

// ── Rows: one browser that opened the assessment ───────────────────────────

export interface EventRow {
  session_id: string;
  order_id: string | null;
  event: string;
  step: number | null;
  step_key: string | null;
  /** Chosen options. Only the number of symptoms picked on the first screen is ever used here. */
  answer: unknown;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export type UpsellOffer = "full" | "starter";

export interface Row {
  /** The browser's random id (bloomia_funnel_events.session_id) */
  id: string;
  /** The order her answers were saved in: the furthest one when this browser started several */
  order_id: string | null;
  /** Every order this browser's events name */
  order_ids: string[];
  /** partial: still in the assessment. completed: gave her email on the last screen. paid: bought */
  status: "partial" | "completed" | "paid";
  /** The order's own status (incomplete, pending, paid, delivered, failed); null before the first answer is saved */
  order_status: string | null;
  /** The furthest screen answered, by its position in lib/quiz.ts: 0 = opened only, FINAL_STEP = email given */
  current_step: number;
  /** She picked one symptom only, so "Which one is hardest to live with?" was never shown to her */
  skipped_worst: boolean;
  email: string | null;
  order_viewed: boolean;
  checkout_started: boolean;
  success_viewed: boolean;
  /** The sleep program offered after payment: which offers she saw, said yes to (pressed the button), declined */
  upsell: { viewed: UpsellOffer[]; accepted: UpsellOffer[]; declined: UpsellOffer[] };
  reminder_emails: number[];
  addons: AddonId[];
  program: "full" | "starter" | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  referrer: string | null;
  landing_page: string | null;
  /** True on a screen up to 740 px wide; null when not recorded */
  mobile: boolean | null;
  /** Any opening of the assessment by this browser carried utm_source=test */
  test_tag: boolean;
  /** When the assessment was first opened, in the window read */
  created_at: string;
  /** The last thing this browser did */
  updated_at: string;
}

/** Funnel events since a date (every one with null), oldest first */
export async function fetchEvents(since: Date | null): Promise<EventRow[]> {
  const db = database();
  return fetchAll<EventRow>((from, to) => {
    let query = db.from(EVENTS).select("session_id, order_id, event, step, step_key, answer, meta, created_at");
    if (since) query = query.gte("created_at", since.toISOString());
    return query.order("created_at", { ascending: true }).order("id", { ascending: true }).range(from, to) as unknown as PromiseLike<Paged<EventRow>>;
  });
}

const metaText = (meta: Record<string, unknown> | null, key: string): string | null => text(meta?.[key]);

/** Which of a browser's orders says the most about her: the paid one, else the furthest */
function bestOrder(orders: OrderRow[]): OrderRow | undefined {
  const rank = (o: OrderRow) => (isPaidStatus(o.status) ? 3 : o.status === "pending" ? 2 : o.email ? 1 : 0);
  return [...orders].sort((a, b) => rank(b) - rank(a) || b.current_step - a.current_step || b.created_at.localeCompare(a.created_at))[0];
}

/**
 * Rows from events and the orders they name: the newest first. No database here, so the
 * counting can be checked on made-up events.
 *
 * A woman who gets a reminder email and opens her order on another device does it under
 * another browser id. Those events carry her order, so they are folded into the row of the
 * browser that opened the assessment: she is one visitor, counted once.
 */
export function buildRows(events: EventRow[], orders: Map<string, OrderRow>): Row[] {
  const bySession = new Map<string, EventRow[]>();
  for (const event of events) {
    const list = bySession.get(event.session_id);
    if (list) list.push(event);
    else bySession.set(event.session_id, [event]);
  }

  const firstOpen = (list: EventRow[]) => list.find((e) => e.event === "quiz_opened")?.created_at;
  const opened = Array.from(bySession.entries())
    .filter(([, list]) => firstOpen(list))
    .sort((a, b) => (firstOpen(a[1]) as string).localeCompare(firstOpen(b[1]) as string));

  // An order belongs to the first browser that opened the assessment and names it
  const ownerOf = new Map<string, string>();
  for (const [id, list] of opened) {
    for (const event of list) if (event.order_id && !ownerOf.has(event.order_id)) ownerOf.set(event.order_id, id);
  }
  const openedIds = new Set(opened.map(([id]) => id));
  const folded = new Map<string, EventRow[]>();
  const fold = (owner: string, event: EventRow) => folded.set(owner, [...(folded.get(owner) ?? []), event]);
  for (const [id, list] of Array.from(bySession.entries())) {
    const owners = new Set(list.map((e) => (e.order_id ? ownerOf.get(e.order_id) : undefined)).filter((o): o is string => Boolean(o) && o !== id));
    // A browser that never opened the assessment and only ever touched one woman's order is
    // her other device: everything it did is hers, the sleep program offer included (those
    // events carry no order).
    const only = !openedIds.has(id) && owners.size === 1 ? Array.from(owners)[0] : null;
    for (const event of list) {
      const owner = event.order_id ? ownerOf.get(event.order_id) : undefined;
      if (owner && owner !== id) fold(owner, event);
      else if (only && !event.order_id) fold(only, event);
    }
  }

  const rows: Row[] = [];
  for (const [id, list] of opened) {
    // What this browser did for an order that belongs to another row is told there
    const own = list.filter((e) => !e.order_id || (ownerOf.get(e.order_id) ?? id) === id);
    const opens = own.filter((e) => e.event === "quiz_opened");
    if (opens.length === 0) continue;
    const all = [...own, ...(folded.get(id) ?? [])];
    const reached = new Set(all.map((e) => e.event));

    const orderIds = Array.from(new Set(all.map((e) => e.order_id).filter((v): v is string => Boolean(v))));
    const order = bestOrder(orderIds.map((orderId) => orders.get(orderId)).filter((o): o is OrderRow => Boolean(o)));

    const paid = isPaidStatus(order?.status);
    const checkout = reached.has("checkout_started") || paid || order?.status === "pending" || Boolean(order?.stripe_session_id);
    const gaveEmail = reached.has("quiz_completed") || Boolean(order?.email) || checkout;

    const steps = all.filter((e) => e.event === "step_completed");
    const furthest = Math.max(0, order?.current_step ?? 0, ...steps.map((e) => e.step ?? 0));
    const current = gaveEmail ? FINAL_STEP : Math.min(furthest, FINAL_STEP);

    // Was the "hardest one" screen shown to her? Her own answer to it says yes; else the
    // number of symptoms she picked; else, having gone past it with no trace of it, no.
    const symptoms = [...steps].reverse().find((e) => e.step_key === "symptoms" && Array.isArray(e.answer));
    const skippedWorst = steps.some((e) => e.step_key === "worst_symptom")
      ? false
      : symptoms
        ? (symptoms.answer as unknown[]).length <= 1
        : current > WORST_STEP;

    const offers = (name: string): UpsellOffer[] =>
      Array.from(new Set(all.filter((e) => e.event === name).map((e) => (e.meta?.offer === "starter" ? "starter" : "full"))));

    const first = opens[0];
    rows.push({
      id,
      order_id: order?.id ?? orderIds[0] ?? null,
      order_ids: orderIds,
      status: paid ? "paid" : gaveEmail ? "completed" : "partial",
      order_status: order?.status ?? null,
      current_step: current,
      skipped_worst: skippedWorst,
      email: order?.email ?? null,
      order_viewed: reached.has("order_viewed"),
      checkout_started: checkout,
      success_viewed: reached.has("success_viewed"),
      upsell: { viewed: offers("upsell_viewed"), accepted: offers("upsell_accepted"), declined: offers("upsell_declined") },
      reminder_emails: order?.reminder_emails ?? [],
      addons: order?.addons ?? [],
      program: order?.program ?? null,
      utm_source: metaText(first.meta, "utm_source"),
      utm_medium: metaText(first.meta, "utm_medium"),
      utm_campaign: metaText(first.meta, "utm_campaign"),
      referrer: metaText(first.meta, "referrer"),
      landing_page: metaText(first.meta, "landing_page"),
      mobile: typeof first.meta?.mobile === "boolean" ? first.meta.mobile : null,
      test_tag: opens.some((e) => metaText(e.meta, "utm_source")?.trim().toLowerCase() === "test"),
      created_at: first.created_at,
      updated_at: all.reduce((latest, e) => (e.created_at > latest ? e.created_at : latest), first.created_at),
    });
  }
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Assessments opened since a date (every one still kept with null), newest first */
export async function fetchRows(since: Date | null): Promise<Row[]> {
  const events = await fetchEvents(since);
  const orders = await fetchOrders(events.map((e) => e.order_id).filter((id): id is string => Boolean(id)));
  return buildRows(events, orders);
}

// ── How far a row went ─────────────────────────────────────────────────────

export function reachedStep1(row: Row): boolean {
  return row.current_step >= 1 || row.status !== "partial";
}

/** Gave her email: the last screen of the assessment */
export function hasEmail(row: Row): boolean {
  return row.status !== "partial";
}

/** Pressed the pay button on the order page */
export function startedCheckout(row: Row): boolean {
  return row.checkout_started || row.status === "paid";
}

export const isPaid = (row: Row): boolean => row.status === "paid";

/** Whether she answered screen `n` (its position in lib/quiz.ts, from 1). A later screen proves the earlier ones. */
export function answeredScreen(row: Row, n: number): boolean {
  if (n === WORST_STEP && row.skipped_worst) return false;
  return row.current_step >= n;
}

/** Whether screen `n` was put in front of her */
export function sawScreen(row: Row, n: number): boolean {
  if (n <= 1) return true;
  if (n === WORST_STEP) return !row.skipped_worst && answeredScreen(row, n - 1);
  // The screen after the conditional one is reached from it, or straight from the one before
  if (n === WORST_STEP + 1 && row.skipped_worst) return answeredScreen(row, WORST_STEP - 1);
  return answeredScreen(row, n - 1);
}

export const screenLabel = (n: number): string => {
  const screen = SCREENS[n - 1];
  if (!screen) return `Screen ${n}`;
  const note = n === WORST_STEP ? " (only shown after several symptoms were picked)" : n === FINAL_STEP ? " (her email)" : "";
  return `Screen ${n} · ${screen.title}${note}`;
};

export type FunnelStepId = "quiz_opened" | `screen:${string}` | "order_viewed" | "checkout_started" | "paid";

export interface FunnelStep {
  id: FunnelStepId;
  label: string;
  reached: (row: Row) => boolean;
}

/** The whole path, in order: opening the assessment, each screen answered, the order page, the pay button, the payment */
export const FUNNEL_STEPS: FunnelStep[] = [
  { id: "quiz_opened", label: "Assessment opened", reached: () => true },
  ...SCREENS.map((screen, i): FunnelStep => ({
    id: `screen:${String(screen.key)}`,
    label: `${screenLabel(i + 1)}: answered`,
    reached: (row) => answeredScreen(row, i + 1),
  })),
  { id: "order_viewed", label: "Order page seen (her result and the offer)", reached: (row) => row.order_viewed || startedCheckout(row) },
  { id: "checkout_started", label: "Pay button pressed (Stripe's payment page)", reached: startedCheckout },
  { id: "paid", label: "Paid", reached: isPaid },
];

export interface StepRow {
  id: string;
  label: string;
  /** Visitors who reached this step */
  count: number;
}

/** How many of these visitors reached each step of the funnel, in order */
export function stepsOf(rows: Row[]): StepRow[] {
  return FUNNEL_STEPS.map((step) => ({ id: step.id, label: step.label, count: rows.filter(step.reached).length }));
}

/** The last step a visitor reached, as a label */
export function stoppedAt(row: Row): string {
  let last = FUNNEL_STEPS[0].label;
  for (const step of FUNNEL_STEPS) if (step.reached(row)) last = step.label;
  return last;
}

// ── Payments ───────────────────────────────────────────────────────────────

export interface Payment {
  /** The Stripe Checkout Session; "estimate:…" when Stripe could not be read */
  id: string;
  order_id: string;
  /** protocol: a first purchase. extra: something added afterwards */
  kind: "protocol" | "extra";
  amount_cents: number;
  /** Add-ons ticked at checkout (a first purchase) */
  addons: AddonId[];
  /** What was added afterwards: an add-on, or full | starter | rest for the sleep program */
  item: string | null;
  /** What was bought, in words: "Protocol + Wind-down audio pack" */
  what: string;
  created_at: string;
}

export interface PaymentsRead {
  /** Newest first */
  payments: Payment[];
  /** The order of every payment */
  orders: Map<string, OrderRow>;
  /** Set when Stripe could not be read: the payments are then worked out from the orders, at list prices */
  error: string | null;
}

export const itemName = (item: string | null): string =>
  isAddonId(item) ? ADDONS[item].name : isProgramId(item) ? PROGRAMS[item].name : item || "unknown item";

const basket = (addons: AddonId[]): string => ["Protocol", ...addons.map((id) => ADDONS[id].name)].join(" + ");

/** Whether the order holds what a later purchase paid for */
export function owns(order: OrderRow, item: string | null): boolean {
  if (isAddonId(item)) return order.addons.includes(item);
  if (item === "starter") return order.program !== null;
  if (item === "full" || item === "rest") return order.program === "full";
  return false;
}

/**
 * When Stripe cannot be read: one payment per paid order at the list price of the Protocol
 * and of every add-on the order holds (whether ticked at checkout or added later cannot be
 * told apart), on the day it was delivered; and one per sleep program, on the day it started.
 */
async function estimatedPayments(since: Date | null): Promise<{ payments: Payment[]; orders: Map<string, OrderRow> }> {
  const paid = await fetchOrdersByStatus(PAID_STATUSES, since);
  const payments: Payment[] = [];
  const orders = new Map<string, OrderRow>();
  const inWindow = (iso: string) => !since || new Date(iso) >= since;
  for (const order of paid) {
    orders.set(order.id, order);
    const at = order.delivered_at ?? order.updated_at;
    if (inWindow(at)) {
      payments.push({
        id: `estimate:${order.id}`,
        order_id: order.id,
        kind: "protocol",
        amount_cents: PROTOCOL.cents + order.addons.reduce((sum, id) => sum + ADDONS[id].cents, 0),
        addons: order.addons,
        item: null,
        what: basket(order.addons),
        created_at: at,
      });
    }
    if (order.program && order.program_started_at && inWindow(order.program_started_at)) {
      payments.push({
        id: `estimate:${order.id}:program`,
        order_id: order.id,
        kind: "extra",
        amount_cents: PROGRAMS[order.program].cents,
        addons: [],
        item: order.program,
        what: PROGRAMS[order.program].name,
        created_at: order.program_started_at,
      });
    }
  }
  return { payments: payments.sort((a, b) => b.created_at.localeCompare(a.created_at)), orders };
}

/** Payments since a date (every one with null), newest first */
export async function fetchPayments(since: Date | null): Promise<PaymentsRead> {
  try {
    if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_SECRET_KEY is not set");
    const sessions = await stripe.checkout.sessions
      .list({ limit: 100, status: "complete", ...(since ? { created: { gte: Math.floor(since.getTime() / 1000) } } : {}) })
      .autoPagingToArray({ limit: 3000 });
    // The account may serve other apps: a session is ours when it names one of our orders
    const candidates = sessions.filter((s) => UUID.test(s.metadata?.order_id ?? "") && s.payment_status !== "unpaid");
    const orders = await fetchOrders(candidates.map((s) => s.metadata?.order_id as string));
    const payments = candidates
      .filter((s) => orders.has(s.metadata?.order_id as string))
      .map((s): Payment => {
        const kind = s.metadata?.kind === "extra" ? "extra" : "protocol";
        const addons = kind === "protocol" ? (s.metadata?.addons ?? "").split(",").filter(isAddonId) : [];
        const item = kind === "extra" ? s.metadata?.item || null : null;
        return {
          id: s.id,
          order_id: s.metadata?.order_id as string,
          kind,
          amount_cents: s.amount_total ?? 0,
          addons,
          item,
          what: kind === "extra" ? itemName(item) : basket(addons),
          created_at: new Date(s.created * 1000).toISOString(),
        };
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return { payments, orders, error: null };
  } catch (err) {
    const error = err instanceof Error ? err.message : "Stripe request failed";
    return { ...(await estimatedPayments(since)), error };
  }
}

/** What to tell a reader when the money was not read from Stripe */
export const ESTIMATE_NOTE =
  "revenue is ESTIMATED from the list prices (lib/offers.ts), on the day each order was delivered: discount codes are not taken off, " +
  "an add-on bought later is counted with its order, and a $0 test order cannot be told from a sale";

/** The orders that are tests: those of a test row, those with a test address, those paid $0 */
export function testOrderIds(rows: Row[], tests: Map<string, string>, read: PaymentsRead, testEmails: Set<string>): Set<string> {
  const ids = new Set<string>(freeOrderIds(read.payments));
  for (const row of rows) if (tests.has(row.id)) for (const id of row.order_ids) ids.add(id);
  for (const order of Array.from(read.orders.values())) if (testAddressReason(order.email, testEmails)) ids.add(order.id);
  return ids;
}

/** Paid orders of one basket */
export interface PlanRow {
  id: string;
  /** "Protocol", "Protocol + A page for your partner" */
  label: string;
  orders: number;
  revenueCents: number;
}

/** Payments by what was in them, the best seller first */
export function ordersByPlan(payments: Payment[]): PlanRow[] {
  const groups = new Map<string, Payment[]>();
  for (const payment of payments) groups.set(payment.what, [...(groups.get(payment.what) ?? []), payment]);
  return Array.from(groups.entries())
    .map(([label, bought]) => ({ id: label, label, orders: bought.length, revenueCents: bought.reduce((sum, p) => sum + p.amount_cents, 0) }))
    .sort((a, b) => b.revenueCents - a.revenueCents || b.orders - a.orders);
}

// ── Days and periods ───────────────────────────────────────────────────────

export interface DayMetrics {
  /** UTC day, YYYY-MM-DD */
  date: string;
  opens: number;
  starts: number;
  emails: number;
  checkouts: number;
  /** Assessments opened that day by the owner or a test: left out of the four counts above */
  testOpens: number;
  /** First purchases paid that day, with money collected */
  orders: number;
  /** First purchases that are tests (paid $0 with a 100% discount code, or the owner's): never counted as orders */
  freeOrders: number;
  /** Purchases made after the order, by buyers: an add-on or the sleep program */
  laterOrders: number;
  /** Everything collected that day, in cents, after discount codes, before refunds: orders and later purchases */
  revenueCents: number;
}

export interface PeriodTotals extends Omit<DayMetrics, "date"> {
  /** orders / starts, 0 to 1 */
  conversion: number;
}

export interface SourceRow {
  label: string;
  opens: number;
  starts: number;
  emails: number;
  paid: number;
}

export function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function emptyDay(date: string): DayMetrics {
  return { date, opens: 0, starts: 0, emails: 0, checkouts: 0, testOpens: 0, orders: 0, freeOrders: 0, laterOrders: 0, revenueCents: 0 };
}

function sum(days: DayMetrics[]): PeriodTotals {
  const t = { opens: 0, starts: 0, emails: 0, checkouts: 0, testOpens: 0, orders: 0, freeOrders: 0, laterOrders: 0, revenueCents: 0 };
  for (const d of days) {
    t.opens += d.opens;
    t.starts += d.starts;
    t.emails += d.emails;
    t.checkouts += d.checkouts;
    t.testOpens += d.testOpens;
    t.orders += d.orders;
    t.freeOrders += d.freeOrders;
    t.laterOrders += d.laterOrders;
    t.revenueCents += d.revenueCents;
  }
  return { ...t, conversion: t.starts > 0 ? t.orders / t.starts : 0 };
}

const SEARCH_ENGINES = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|brave|startpage|qwant)\./;
const AI_ENGINES = /(^|\.)(chatgpt|openai|perplexity|claude|gemini|copilot)\./;

// "source / medium", with search engines and AI assistants called out
export function sourceLabel(row: Pick<Row, "utm_source" | "utm_medium" | "referrer" | "landing_page">): string {
  if (row.utm_source) return `${row.utm_source} / ${row.utm_medium || "(no medium)"}`;
  if (row.referrer) {
    const engine = row.referrer.match(SEARCH_ENGINES)?.[2];
    if (engine) return `${engine} / organic`;
    const ai = row.referrer.match(AI_ENGINES)?.[2];
    return ai ? `${ai} / ai` : `${row.referrer} / referral`;
  }
  return row.landing_page ? "Direct / none" : "Not recorded";
}

export function table(rows: Row[], pick: (r: Row) => string | null | undefined, limit: number): SourceRow[] {
  const map = new Map<string, SourceRow>();
  for (const row of rows) {
    const label = pick(row)?.trim();
    if (!label) continue;
    const entry = map.get(label) ?? { label, opens: 0, starts: 0, emails: 0, paid: 0 };
    entry.opens += 1;
    if (reachedStep1(row)) entry.starts += 1;
    if (hasEmail(row)) entry.emails += 1;
    if (isPaid(row)) entry.paid += 1;
    map.set(label, entry);
  }
  return Array.from(map.values())
    .sort((a, b) => b.opens - a.opens || b.paid - a.paid || a.label.localeCompare(b.label))
    .slice(0, limit);
}

// ── Delivery ───────────────────────────────────────────────────────────────

export interface DeliveryIssue {
  kind: "protocol" | "payment" | "email" | "addon" | "extra";
  /** The first 8 characters of the order's id: never a name, never an address */
  order: string;
  what: string;
  status: string;
  /** The note the site left on the order, with any address or private link taken out */
  lastError: string | null;
  since: string;
}

export interface DeliveryHealth {
  /** First purchases paid in the window read (30 days for the figures), tests included */
  paidOrders: number;
  /** Of them, the Protocol is written and hers */
  delivered: number;
  /** Paid in the last 15 minutes: the Protocol is being written */
  writing: number;
  /** Paid more than 15 minutes ago and still not delivered, whenever that was */
  late: number;
  /** Paid, and the Protocol could not be written after two tries, whenever that was */
  failed: number;
  /** Paid at Stripe, and the order was never marked paid */
  unrecorded: number;
  /** Delivered, but something else she paid for is missing: the email with her link, an add-on, the sleep program */
  incomplete: number;
  /** Delivered orders that still carry the note of an earlier failure: the Protocol was written again since */
  oldNotes: number;
}

/** A paid order should be delivered within minutes: the Protocol is written right after payment */
export const LATE_AFTER_MS = 15 * 60 * 1000;

/** A note the site wrote on an order, safe to show: no address, no private link, one line */
export function scrub(note: string | null | undefined): string | null {
  if (!note) return null;
  return note
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[address]")
    .replace(/\/(plan|protocol|extras|program)\/[A-Za-z0-9_-]{8,}/g, "/$1/[private link]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);
}

const names = (ids: string[]): string => ids.map((id) => itemName(id)).join(", ");

/**
 * Delivery: every paid order whose Protocol is not hers 15 minutes after payment, every
 * failed one, every payment Stripe took that the order does not show (the Protocol itself,
 * an add-on, the sleep program), and every delivered order with a note that something is
 * missing. Tests are included: a test order that fails is a real platform problem.
 */
export async function getDelivery(read: PaymentsRead, now = new Date()): Promise<{ issues: DeliveryIssue[]; health: DeliveryHealth }> {
  const [stuck, noted] = await Promise.all([
    fetchOrdersByStatus(["paid", "failed"], null, 1000),
    // A note stays on an order until someone clears it: older ones are left to the past
    fetchOrdersByStatus(["delivered"], new Date(now.getTime() - 30 * DAY_MS), 3000).then((list) => list.filter((o) => o.error_message)),
  ]);

  const issues: DeliveryIssue[] = [];
  const seen = new Set<string>();
  const add = (order: OrderRow | { id: string; error_message?: string | null }, issue: Omit<DeliveryIssue, "order" | "lastError">) => {
    const key = `${order.id}:${issue.kind}`;
    if (seen.has(key)) return;
    seen.add(key);
    issues.push({ ...issue, order: order.id.slice(0, 8), lastError: scrub(order.error_message) });
  };

  let writing = 0;
  for (const order of stuck) {
    if (order.status === "failed") {
      add(order, { kind: "protocol", what: "A Protocol", status: "failed: she paid and her Protocol could not be written after two tries", since: order.updated_at });
    } else if (now.getTime() - new Date(order.updated_at).getTime() > LATE_AFTER_MS) {
      add(order, { kind: "protocol", what: "A Protocol", status: "paid and still not delivered", since: order.updated_at });
    } else {
      writing += 1;
    }
  }

  let oldNotes = 0;
  for (const order of noted) {
    const note = order.error_message ?? "";
    const listed = (note.match(/\(([^)]*)\)/)?.[1] ?? "").split(",").map((v) => v.trim()).filter(Boolean);
    if (note.startsWith("DELIVERY EMAIL NOT SENT")) {
      add(order, { kind: "email", what: "A delivery email", status: "her Protocol is written and open on her page, but the email with her link was not sent", since: order.updated_at });
    } else if (note.startsWith("PAID ADD-ONS NOT RECORDED")) {
      const missing = listed.filter((id) => !owns(order, id));
      if (missing.length) add(order, { kind: "addon", what: names(missing), status: "paid at checkout and not on her order: she cannot open it", since: order.updated_at });
    } else if (note.startsWith("PAID EXTRA NOT DELIVERED")) {
      const missing = listed.filter((id) => !owns(order, id));
      if (missing.length) add(order, { kind: "extra", what: names(missing), status: "paid after her order and not on it: she cannot open it", since: order.updated_at });
      // On her order after all: what failed is the email that tells her where it is
      else add(order, { kind: "email", what: `The email about ${names(listed) || "a later purchase"}`, status: "what she bought is on her order, but the email that tells her so was not sent", since: order.updated_at });
    } else {
      oldNotes += 1;
    }
  }

  // What Stripe took against what the orders show. Without Stripe there is nothing to compare.
  const health: DeliveryHealth = { paidOrders: 0, delivered: 0, writing, late: 0, failed: 0, unrecorded: 0, incomplete: 0, oldNotes };
  for (const payment of read.payments) {
    const order = read.orders.get(payment.order_id);
    if (!order) continue;
    if (payment.kind === "protocol") {
      health.paidOrders += 1;
      if (order.status === "delivered") health.delivered += 1;
    }
    if (read.error || now.getTime() - new Date(payment.created_at).getTime() <= LATE_AFTER_MS) continue;
    if (payment.kind === "protocol" && !isPaidStatus(order.status)) {
      add(order, {
        kind: "payment",
        what: "A payment",
        status: `Stripe took ${dollars(payment.amount_cents)} and the order was never marked paid (it says "${order.status}"): no Protocol was written`,
        since: payment.created_at,
      });
      continue;
    }
    const missing = payment.kind === "protocol" ? payment.addons.filter((id) => !owns(order, id)) : owns(order, payment.item) ? [] : [payment.item ?? ""];
    if (missing.length) {
      const kind = payment.kind === "protocol" ? "addon" : "extra";
      add(order, { kind, what: names(missing), status: `paid ${kind === "addon" ? "at checkout" : "after her order"} and not on her order: she cannot open it`, since: payment.created_at });
    }
  }

  health.late = issues.filter((i) => i.kind === "protocol" && !i.status.startsWith("failed")).length;
  health.failed = issues.filter((i) => i.kind === "protocol" && i.status.startsWith("failed")).length;
  health.unrecorded = issues.filter((i) => i.kind === "payment").length;
  health.incomplete = issues.filter((i) => i.kind === "email" || i.kind === "addon" || i.kind === "extra").length;
  return { issues, health };
}

// ── The figures ────────────────────────────────────────────────────────────

export interface SystemMetrics {
  generatedAt: string;
  /** Oldest first, METRIC_DAYS days ending today */
  days: DayMetrics[];
  today: DayMetrics;
  yesterday: DayMetrics;
  last7: PeriodTotals;
  prev7: PeriodTotals;
  last30: PeriodTotals;
  /** The paid orders of the last 30 days, by what was in them; tests left out */
  plans30d: PlanRow[];
  /** What buyers added after their order in the last 30 days, by item; tests left out */
  later30d: PlanRow[];
  /** The 7 days ending today: how many visitors reached each step of the funnel */
  steps7d: StepRow[];
  sources7d: SourceRow[];
  landingPages7d: SourceRow[];
  /** Paid customers who did not get what they paid for */
  deliveryIssues: DeliveryIssue[];
  delivery: DeliveryHealth;
  /** Visitors of the last 7 days who got at least one reminder email, and how many of them paid */
  recovery7d: { emailed: number; paidAfterEmail: number };
  /** Set when Stripe could not be read: orders and revenue are then estimated from list prices */
  stripeError: string | null;
  /** True when revenue below is that estimate */
  revenueEstimated: boolean;
}

export async function getSystemMetrics(): Promise<SystemMetrics> {
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const since = new Date(todayStart.getTime() - (METRIC_DAYS - 1) * DAY_MS);

  const [rows, read, testEmails] = await Promise.all([fetchRows(since), fetchPayments(since), loadTestEmails()]);
  const delivery = await getDelivery(read, now);

  // Visitors on one side, tests on the other. Delivery (above) looks at every paid order:
  // a test order that fails is a real platform problem.
  const testIds = findTests(rows, { emails: testEmails, freeOrders: freeOrderIds(read.payments) });
  const visitors = rows.filter((row) => !testIds.has(row.id));
  const tests = rows.filter((row) => testIds.has(row.id));
  const testOrders = testOrderIds(rows, testIds, read, testEmails);

  const byDate = new Map<string, DayMetrics>();
  for (let i = 0; i < METRIC_DAYS; i++) {
    const key = dayKey(new Date(since.getTime() + i * DAY_MS));
    byDate.set(key, emptyDay(key));
  }

  for (const row of visitors) {
    const day = byDate.get(dayKey(new Date(row.created_at)));
    if (!day) continue;
    day.opens += 1;
    if (reachedStep1(row)) day.starts += 1;
    if (hasEmail(row)) day.emails += 1;
    if (startedCheckout(row)) day.checkouts += 1;
  }
  for (const row of tests) {
    const day = byDate.get(dayKey(new Date(row.created_at)));
    if (day) day.testOpens += 1;
  }

  const real = read.payments.filter((p) => !testOrders.has(p.order_id));
  for (const payment of read.payments) {
    const day = byDate.get(dayKey(new Date(payment.created_at)));
    if (!day) continue;
    if (testOrders.has(payment.order_id)) {
      if (payment.kind === "protocol") day.freeOrders += 1;
      continue;
    }
    if (payment.kind === "protocol") day.orders += 1;
    else day.laterOrders += 1;
    day.revenueCents += payment.amount_cents;
  }

  const days = Array.from(byDate.values());
  const weekStart = new Date(todayStart.getTime() - 6 * DAY_MS);
  const weekRows = visitors.filter((r) => new Date(r.created_at) >= weekStart);
  const emailed = weekRows.filter((r) => r.reminder_emails.some((id) => id > 0));

  return {
    generatedAt: now.toISOString(),
    days,
    today: days[days.length - 1],
    yesterday: days[days.length - 2],
    last7: sum(days.slice(-7)),
    prev7: sum(days.slice(-14, -7)),
    last30: sum(days),
    plans30d: ordersByPlan(real.filter((p) => p.kind === "protocol")),
    later30d: ordersByPlan(real.filter((p) => p.kind === "extra")),
    steps7d: stepsOf(weekRows),
    sources7d: table(weekRows, sourceLabel, 12),
    landingPages7d: table(weekRows, (r) => r.landing_page, 12),
    deliveryIssues: delivery.issues,
    delivery: delivery.health,
    recovery7d: { emailed: emailed.length, paidAfterEmail: emailed.filter(isPaid).length },
    stripeError: read.error,
    revenueEstimated: Boolean(read.error),
  };
}
