// What an order holds beyond the Protocol: add-ons bought, the sleep program, its diary.
// All of it lives in one jsonb column, bloomia_protocol_orders.extras (supabase/schema.sql).
//
// Reading never throws: if the column is not there yet (the schema was not re-run) or the
// read fails, the order simply has no extras, and buying and receiving the Protocol works
// exactly as before.

import { supabase } from "@/lib/supabase";
import type { AddonId } from "@/lib/offers";
import type { DiaryEntry } from "@/types/program";
import type { IntakeData } from "@/types/intake";

export interface OrderExtras {
  /** Add-ons paid for */
  addons?: AddonId[];
  /** Sleep program bought: every session, or the first two */
  program?: "full" | "starter";
  /** ISO time she bought it: sessions open counted from here */
  program_started_at?: string;
  /** Her answers to the safety questions. Any true: no sleep-window part. Absent: not answered yet. */
  program_screen?: Record<string, boolean>;
  /** The time she gets up every day, "HH:MM", chosen in session 2 */
  rise_time?: string;
  /** By the date of the morning it was filled in for, "YYYY-MM-DD" */
  diary?: Record<string, DiaryEntry>;
  /** ISO time the Protocol was delivered: the date on its cover, and day 0 of the buyer emails */
  delivered_at?: string;
  /** Ids of the buyer emails already sent (app/api/buyer-emails) */
  buyer_emails?: number[];
  /** ISO time of the last one, so offers are spaced out */
  last_buyer_email_at?: string;
}

// ── A sample buyer, on a developer's machine only ──
//
// /extras/sample-order-preview-0000 and /program/sample-order-preview-0000 show a made-up
// buyer who owns everything, nine days into the sleep program, without Stripe or Supabase.
// What you save there (safety answers, diary, getting-up time) is kept in memory until the
// dev server restarts. Never available on the live site.

export const SAMPLE_TOKEN = "sample-order-preview-0000";
const SAMPLE_ID = "00000000-sample";
const sampleAllowed = process.env.NODE_ENV !== "production";
const sampleStore = globalThis as { __bloomiaSampleExtras?: OrderExtras };

function sampleExtras(): OrderExtras {
  if (!sampleStore.__bloomiaSampleExtras) {
    const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    sampleStore.__bloomiaSampleExtras = {
      addons: ["partner", "audio"],
      program: "full",
      program_started_at: daysAgo(9),
      delivered_at: daysAgo(9),
    };
  }
  return sampleStore.__bloomiaSampleExtras;
}

export async function readExtras(orderId: string): Promise<OrderExtras> {
  if (sampleAllowed && orderId === SAMPLE_ID) return sampleExtras();
  try {
    const { data, error } = await supabase
      .from("bloomia_protocol_orders")
      .select("extras")
      .eq("id", orderId)
      .maybeSingle();
    if (error || !data) return {};
    const extras = (data as { extras?: unknown }).extras;
    return extras && typeof extras === "object" ? (extras as OrderExtras) : {};
  } catch {
    return {};
  }
}

/**
 * Change an order's extras. `change` gets what is stored now and returns the new whole.
 * Throws if it cannot be saved, so a caller never tells a buyer something was recorded
 * when it was not.
 */
export async function updateExtras(
  orderId: string,
  change: (current: OrderExtras) => OrderExtras
): Promise<OrderExtras> {
  if (sampleAllowed && orderId === SAMPLE_ID) {
    sampleStore.__bloomiaSampleExtras = change(sampleExtras());
    return sampleStore.__bloomiaSampleExtras;
  }
  const { data, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("extras")
    .eq("id", orderId)
    .single();
  if (error || !data) throw new Error(`extras: could not read order ${orderId}: ${error?.message ?? "not found"}`);
  const current = ((data as { extras?: OrderExtras }).extras ?? {}) as OrderExtras;
  const next = change(current);
  const { error: saveError } = await supabase
    .from("bloomia_protocol_orders")
    .update({ extras: next })
    .eq("id", orderId);
  if (saveError) throw new Error(`extras: could not save order ${orderId}: ${saveError.message}`);
  return next;
}

export interface BuyerOrder {
  id: string;
  name: string;
  email: string;
  status: string;
  intake: IntakeData;
  hasProtocol: boolean;
  extras: OrderExtras;
}

/** The order behind a buyer's private link (/protocol/<token> and the pages next to it). */
export async function orderByToken(token: string): Promise<BuyerOrder | null> {
  if (!/^[A-Za-z0-9_-]{16,}$/.test(token)) return null;
  if (sampleAllowed && token === SAMPLE_TOKEN) {
    const { sampleIntake } = await import("@/lib/sampleProtocol");
    return {
      id: SAMPLE_ID,
      name: sampleIntake.name ?? "Sample",
      email: "sample@example.com",
      status: "delivered",
      intake: sampleIntake,
      hasProtocol: true,
      extras: sampleExtras(),
    };
  }
  const { data, error } = await supabase
    .from("bloomia_protocol_orders")
    .select("id, name, email, status, intake_data, protocol_data")
    .eq("access_token", token)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    name: data.name ?? "",
    email: data.email ?? "",
    status: data.status ?? "",
    intake: (data.intake_data ?? {}) as IntakeData,
    hasProtocol: Boolean(data.protocol_data),
    extras: await readExtras(data.id),
  };
}

export const hasAddon = (extras: OrderExtras, id: AddonId): boolean => (extras.addons ?? []).includes(id);
