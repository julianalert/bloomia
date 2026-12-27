// Funnel tracking, browser side. Every event goes to two places:
//   1. /api/track → the bloomia_funnel_events table in Supabase (the reporting source)
//   2. Simple Analytics, as a named event (the script is in app/layout.tsx)
// Two of them are also told to Meta, by name only (lib/meta-pixel.ts): the assessment
// completed and the pay button pressed.
// Tracking never blocks or breaks the page: every failure is swallowed.

import { trackMetaCheckout, trackMetaLead } from "./meta-pixel";

const SESSION_KEY = "bloomia_session";
const ATTRIBUTION_KEY = "bloomia_attribution";
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const MAX = 200;

// Ad platforms tag clicks with an id even when the link has no UTM parameters.
const CLICK_IDS: { param: string; source: string; medium: string }[] = [
  { param: "fbclid", source: "facebook", medium: "social" },
  { param: "gclid", source: "google", medium: "cpc" },
  { param: "ttclid", source: "tiktok", medium: "paid" },
  { param: "msclkid", source: "bing", medium: "cpc" },
];

export type Attribution = Partial<
  Record<(typeof UTM_KEYS)[number] | "referrer" | "landing_page", string>
>;

export type TrackEvent =
  | "quiz_opened"
  | "step_viewed"
  | "step_completed"
  | "step_back"
  | "quiz_completed"
  | "result_viewed"
  | "order_viewed"
  | "checkout_started"
  | "success_viewed"
  // The sleep program offered after payment: meta.offer is "full" or "starter"
  | "upsell_viewed"
  | "upsell_accepted"
  | "upsell_declined";

interface TrackProps {
  step?: number;
  step_key?: string;
  /** Defaults to the order kept in sessionStorage by the assessment */
  order_id?: string | null;
  /** Chosen options only. Never anything the visitor typed. */
  answer?: string | string[];
  meta?: Record<string, string | number | boolean | null | undefined>;
}

function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** One id per browser, so a visitor who comes back counts once. */
export function sessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = uuid();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return uuid(); // private mode: a new id per page, tracking still works
  }
}

function readStored(): Attribution | null {
  try {
    const raw = localStorage.getItem(ATTRIBUTION_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" ? (parsed as Attribution) : null;
  } catch {
    return null;
  }
}

/**
 * Remember where this visitor came from. Runs on every page (see
 * components/attribution.tsx). A visit that arrives on a tagged link replaces
 * what was remembered; an untagged visit only fills an empty slot.
 */
export function captureAttribution(): Attribution {
  const stored = readStored();
  try {
    const params = new URLSearchParams(window.location.search);
    const found: Attribution = {};
    for (const key of UTM_KEYS) {
      const value = params.get(key)?.trim().slice(0, MAX);
      if (value) found[key] = value;
    }
    if (!found.utm_source) {
      const click = CLICK_IDS.find((c) => params.has(c.param));
      if (click) {
        found.utm_source = click.source;
        found.utm_medium = found.utm_medium ?? click.medium;
      }
    }
    const tagged = Object.keys(found).length > 0;
    if (stored && !tagged) return stored;

    let referrer: string | undefined;
    if (document.referrer) {
      const host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host && host !== window.location.hostname.replace(/^www\./, "")) referrer = host.slice(0, MAX);
    }
    const next: Attribution = {
      ...found,
      ...(referrer ? { referrer } : {}),
      landing_page: window.location.pathname.slice(0, MAX),
    };
    localStorage.setItem(ATTRIBUTION_KEY, JSON.stringify(next));
    return next;
  } catch {
    return stored ?? {};
  }
}

declare global {
  interface Window {
    sa_event?: (name: string, metadata?: Record<string, unknown>) => void;
  }
}

/** Simple Analytics event names: lowercase letters, digits and underscores */
function saName(event: TrackEvent, props: TrackProps): string {
  if (event === "step_completed" && props.step) {
    return `quiz_step_${String(props.step).padStart(2, "0")}_${props.step_key ?? ""}`.replace(/[^a-z0-9_]/g, "");
  }
  return event;
}

export function track(event: TrackEvent, props: TrackProps = {}): void {
  if (typeof window === "undefined") return;
  try {
    let orderId: string | null = props.order_id ?? null;
    try {
      orderId = orderId ?? sessionStorage.getItem("orderId");
    } catch {
      /* ignore */
    }

    const body = JSON.stringify({
      session_id: sessionId(),
      order_id: orderId,
      event,
      step: props.step,
      step_key: props.step_key,
      answer: props.answer,
      meta: {
        ...props.meta,
        path: window.location.pathname,
        mobile: window.matchMedia("(max-width: 740px)").matches,
        ...(event === "quiz_opened" ? captureAttribution() : {}),
      },
    });

    // keepalive lets the request finish when the page is being left
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});

    // Views and back taps would only add noise there
    if (event !== "step_viewed" && event !== "step_back") {
      // Simple Analytics' own queue: holds events fired before its script has loaded
      if (!window.sa_event) {
        const queue = ((...args: unknown[]) => {
          (queue.q = queue.q ?? []).push(args);
        }) as Window["sa_event"] & { q?: unknown[][] };
        window.sa_event = queue;
      }
      window.sa_event?.(saName(event, props));
    }

    if (event === "quiz_completed") trackMetaLead();
    if (event === "checkout_started") trackMetaCheckout();
  } catch {
    /* tracking must never break the page */
  }
}
