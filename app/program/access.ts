// Who may open what in the sleep program, and when. Shared by the program pages and the
// program API routes so they can never disagree. Server only: it reads the order.

import { orderByToken, type BuyerOrder, type OrderExtras } from "@/lib/extras";
import { STARTER_SESSIONS } from "@/lib/offers";
import { PROGRAM } from "@/lib/programContent";
import type { ProgramSection, ProgramSession } from "@/types/program";

export const PROGRAM_WEEKS = 8;
const DAY_MS = 86_400_000;

/** Whole days since she bought the program; 0 when the date is missing or unreadable */
export function daysSince(startedAt: string | undefined, now: number = Date.now()): number {
  const started = Date.parse(startedAt ?? "");
  if (Number.isNaN(started)) return 0;
  return Math.max(0, Math.floor((now - started) / DAY_MS));
}

/** "Week 3 of 8": 1 to PROGRAM_WEEKS */
export const weekOf = (day: number): number => Math.min(PROGRAM_WEEKS, Math.floor(day / 7) + 1);

/**
 * unanswered: the safety questions are still to do.
 * window: she does the sleep-window part.
 * no_window: a yes to any question, so she follows the gentler track.
 */
export type Track = "unanswered" | "window" | "no_window";

export function trackOf(extras: OrderExtras): Track {
  const screen = extras.program_screen;
  if (!screen || typeof screen !== "object") return "unanswered";
  return Object.values(screen).some((yes) => yes === true) ? "no_window" : "window";
}

export type SessionState =
  /** She can read it */
  | "open"
  /** Would be open, but the safety questions come first (never session 1) */
  | "needs_screen"
  /** Opens later in the schedule */
  | "locked_date"
  /** Not part of what she bought */
  | "locked_purchase";

export interface SessionAccess {
  state: SessionState;
  /** ISO time it opens, when locked by date and the start date is known */
  opensAt?: string;
}

export function sessionAccess(session: ProgramSession, extras: OrderExtras, now: number = Date.now()): SessionAccess {
  const bought = extras.program === "full" || (extras.program === "starter" && session.number <= STARTER_SESSIONS);
  if (!bought) return { state: "locked_purchase" };

  if (daysSince(extras.program_started_at, now) < session.unlockDay) {
    const started = Date.parse(extras.program_started_at ?? "");
    return {
      state: "locked_date",
      opensAt: Number.isNaN(started) ? undefined : new Date(started + session.unlockDay * DAY_MS).toISOString(),
    };
  }

  if (session.number !== 1 && trackOf(extras) === "unanswered") return { state: "needs_screen" };
  return { state: "open" };
}

/** The sessions in reading order */
export const sessionsInOrder = (): ProgramSession[] => [...PROGRAM.sessions].sort((a, b) => a.number - b.number);

/**
 * Session 2 is where she picks her getting-up time and the plan begins. Until she can open
 * it, there is no plan to show and no getting-up time to save.
 */
export function planAccess(extras: OrderExtras, now: number = Date.now()): SessionAccess {
  const second = PROGRAM.sessions.find((s) => s.number === 2);
  return second ? sessionAccess(second, extras, now) : { state: "locked_date" };
}

/** The sections of a session she should see, given her track */
export function sectionsFor(session: ProgramSession, track: Track): ProgramSection[] {
  return session.sections.filter((section) => !section.audience || (track !== "unanswered" && section.audience === track));
}

/** For the API routes: the order behind a token, if it has the sleep program */
export async function programOrder(
  token: unknown
): Promise<{ order: BuyerOrder } | { error: string; status: number }> {
  if (typeof token !== "string") return { error: "This link is not valid.", status: 400 };
  const order = await orderByToken(token);
  if (!order) return { error: "This link is not valid.", status: 404 };
  if (order.extras.program !== "full" && order.extras.program !== "starter") {
    return { error: "This link has no sleep program.", status: 403 };
  }
  return { order };
}
