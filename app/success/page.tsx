"use client";

// The confirmation page. Two jobs:
//
// 1. Tell her the payment went through and open her Protocol as soon as it is built (it asks
//    /api/order-status every few seconds; the email is the fallback).
// 2. While she waits, offer the sleep program once (lib/offers.ts): the full eight weeks,
//    and if she says no, the first two weeks. Saying yes takes her to Stripe's payment page
//    again: no card is kept and nothing is charged from this page.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import { PROGRAMS, dollars } from "@/lib/offers";
import { track } from "@/lib/track";
import "./success.css";

const CONTACT = "hello@getbloomia.com";

/** How often the page asks whether the Protocol is built, and for how long before it stops. */
const ASK_EVERY_MS = 3000;
const GIVE_UP_AFTER_MS = 6 * 60 * 1000;

/** Set once she has answered the offer, so a reload does not ask again */
const ANSWERED_KEY = "bloomia_program_offer";

/** building: being written. ready: can be opened. late: failed or slow; it will come by email. */
type View = "building" | "ready" | "late";

/** Which offer is on screen: the full program, the first two weeks, or none */
type Offer = "full" | "starter" | "none";

const WAKE_PHRASES: Record<string, string> = {
  "1–2 times": "once or twice a night",
  "3–4 times": "three or four times a night",
  "More than 4": "more than four times a night",
};

const next: Record<View, string[]> = {
  building: [
    "Your Protocol is being built from your assessment right now.",
    "It opens on this page as soon as it’s ready — usually within a few minutes.",
    "The link is also sent to your email, so you can come back to it any time.",
  ],
  ready: [
    "Open your Protocol with the button above.",
    "The same link is in your inbox, so you can come back to it any time.",
    "Print it, or save it as a PDF, and take the Doctor’s Brief to your next appointment.",
  ],
  late: [
    "Your payment went through and your order is safe.",
    "Your Protocol is taking longer than usual to build. You don’t need to wait on this page.",
    "The link will arrive by email as soon as it’s ready.",
  ],
};

export default function SuccessPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [view, setView] = useState<View>("building");
  const [protocolUrl, setProtocolUrl] = useState<string | null>(null);
  const [offer, setOffer] = useState<Offer>("none");
  const [wake, setWake] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const [programUrl, setProgramUrl] = useState<string | null>(null);
  const [extrasUrl, setExtrasUrl] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);
  const shown = useRef<Offer>("none");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSessionId(params.get("session_id"));
    const justAdded = params.get("added");
    setAdded(justAdded);

    // What she said about her nights, read before the saved assessment is cleared below
    try {
      const saved = JSON.parse(sessionStorage.getItem("bloomia_quiz") || "null");
      const phrase = WAKE_PHRASES[saved?.data?.wake_freq ?? ""];
      if (phrase) sessionStorage.setItem("bloomia_wake", phrase);
    } catch {
      /* no saved answers: the offer is worded generally */
    }
    setWake(sessionStorage.getItem("bloomia_wake") ?? "");

    // Back from the payment page without paying counts as a "no" to that offer
    const skipped = params.get("skipped");
    if (justAdded) sessionStorage.setItem(ANSWERED_KEY, "yes");
    else if (skipped === "starter") sessionStorage.setItem(ANSWERED_KEY, "no");
    else if (!skipped) track("success_viewed", { order_id: sessionStorage.getItem("orderId") });
    if (!sessionStorage.getItem(ANSWERED_KEY)) setOffer(skipped === "full" ? "starter" : "full");

    // Assessment is complete and paid — clear the working order reference
    // and the saved assessment progress.
    sessionStorage.removeItem("orderId");
    sessionStorage.removeItem("bloomia_quiz");
  }, []);

  useEffect(() => {
    if (offer === "none" || shown.current === offer) return;
    shown.current = offer;
    track("upsell_viewed", { meta: { offer } });
  }, [offer]);

  // Ask until the Protocol is built. A failed lookup is tried again: the email is the fallback.
  useEffect(() => {
    if (!sessionId) return;
    let stopped = false;
    let timer: number | undefined;
    const started = Date.now();

    const ask = async () => {
      try {
        const res = await fetch("/api/order-status", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ session_id: sessionId }),
        });
        if (stopped) return;
        if (res.ok) {
          const body: { state: View | "failed"; url?: string; program?: string; programUrl?: string; extrasUrl?: string } =
            await res.json();
          if (body.programUrl) {
            // She has the program: nothing left to offer
            setProgramUrl(body.programUrl);
            setOffer("none");
          }
          if (body.extrasUrl) setExtrasUrl(body.extrasUrl);
          if (body.state === "ready" && body.url) {
            setProtocolUrl(body.url);
            setView("ready");
            // Keep asking only while a program she just paid for has not shown up yet
            if (!(added && !body.programUrl && Date.now() - started < 60_000)) return;
          } else if (body.state === "failed") {
            setView("late");
            return;
          }
        }
      } catch {
        /* offline for a moment: ask again */
      }
      if (stopped) return;
      if (Date.now() - started > GIVE_UP_AFTER_MS) {
        setView((v) => (v === "ready" ? v : "late"));
        return;
      }
      timer = window.setTimeout(ask, ASK_EVERY_MS);
    };

    ask();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [sessionId, added]);

  async function accept(item: "full" | "starter") {
    if (starting || !sessionId) return;
    setStarting(true);
    setOfferError(null);
    track("upsell_accepted", { meta: { offer: item } });
    try {
      const res = await fetch("/api/buy-extra", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, item, code: sessionStorage.getItem("bloomia_code") }),
      });
      const body = await res.json();
      if (!res.ok || !body.url) throw new Error(body.error || "failed");
      window.location.href = body.url;
    } catch {
      setOfferError("Something went wrong opening the payment page. Please try again.");
      setStarting(false);
    }
  }

  function decline() {
    track("upsell_declined", { meta: { offer } });
    if (offer === "full") {
      setOffer("starter");
    } else {
      sessionStorage.setItem(ANSWERED_KEY, "no");
      setOffer("none");
    }
    setOfferError(null);
  }

  const hasProgram = Boolean(programUrl) || added === "full" || added === "starter";

  return (
    <>
      <FunnelHeader>
        <span className="ok">
          <Icon name="check" strokeWidth={2.4} /> Order confirmed
        </span>
      </FunnelHeader>
      <main className="flow done">
        <div className="panel prose">
          <div className="stamp c5 tick">
            <Icon name="check" strokeWidth={2.2} />
          </div>

          <div className="status" aria-live="polite">
            {view === "ready" ? (
              <>
                <h1>
                  Your Protocol is <em>ready.</em>
                </h1>
                <p>Thank you — it has been built from your assessment and is waiting for you.</p>
                {protocolUrl && (
                  <a className="main open" href={protocolUrl}>
                    Open my Protocol <Icon name="arrow" />
                  </a>
                )}
              </>
            ) : view === "late" ? (
              <>
                <h1>
                  Payment confirmed.
                  <br />
                  Your Protocol is <em>on its way.</em>
                </h1>
                <p>Thank you — your order is in. We&apos;ll email you the link as soon as your Protocol is ready.</p>
              </>
            ) : (
              <>
                <h1>
                  Payment confirmed.
                  <br />
                  Your Protocol is <em>being built.</em>
                </h1>
                <p>
                  Thank you — your order is in. Keep this page open: your personalised Menopause Management Protocol
                  will open here in a few minutes.
                </p>
                <p className="building">
                  <span className="pulse" aria-hidden="true" />
                  Building your Protocol…
                </p>
              </>
            )}
          </div>

          {(hasProgram || extrasUrl) && (
            <div className="owned">
              {hasProgram && (
                <p>
                  <Icon name="check" strokeWidth={2.4} />
                  <span>
                    Your sleep program is added.{" "}
                    {programUrl ? <a href={programUrl}>Open session 1</a> : "The link is on its way to your inbox."}
                  </span>
                </p>
              )}
              {extrasUrl && (
                <p>
                  <Icon name="check" strokeWidth={2.4} />
                  <span>
                    Your add-ons are ready. <a href={extrasUrl}>Open my extras</a>
                  </span>
                </p>
              )}
            </div>
          )}

          {offer !== "none" && !hasProgram && (
            <section className="offer-card" aria-label="An optional extra">
              <div className="eyebrow">{offer === "full" ? "While your Protocol is being built" : "Or start smaller"}</div>
              {offer === "full" ? (
                <>
                  <h2>
                    {wake ? (
                      <>
                        You told us you wake {wake}. <em>This is the part built for that.</em>
                      </>
                    ) : (
                      <>
                        If sleep is part of it, <em>this goes much deeper.</em>
                      </>
                    )}
                  </h2>
                  <p>
                    <strong>{PROGRAMS.full.name}.</strong> Your Protocol gives you four steps for sleep. This is the
                    full method behind them: CBT-I, the approach sleep guidelines recommend first for insomnia, taken
                    one week at a time.
                  </p>
                  <ul>
                    <li>Six sessions over eight weeks. The first opens today</li>
                    <li>A sleep diary that takes two minutes each morning</li>
                    <li>A sleep schedule worked out from your own nights, and adjusted every week</li>
                    <li>Safety questions first, so nothing is asked of you that isn’t right for you</li>
                  </ul>
                </>
              ) : (
                <>
                  <h2>
                    Start with <em>the first two weeks.</em>
                  </h2>
                  <p>
                    Sessions 1 and 2 and the sleep diary: why you wake, the one getting-up time that anchors
                    everything, and the rules that make your bed a place for sleep again. If you want weeks 3 to 8
                    later, they are {dollars(PROGRAMS.rest.cents)}.
                  </p>
                </>
              )}
              {offerError && (
                <p className="notice" role="alert">
                  {offerError}
                </p>
              )}
              <button className="main wide" type="button" onClick={() => accept(offer)} disabled={starting}>
                {starting ? (
                  "Opening secure payment…"
                ) : (
                  <>
                    {offer === "full" ? "Add the sleep program" : "Add the first two weeks"} —{" "}
                    {dollars(PROGRAMS[offer].cents)} <Icon name="arrow" />
                  </>
                )}
              </button>
              <p className="offer-small">
                One payment, no subscription. You confirm on our secure payment page; nothing is charged from here.
              </p>
              <button className="offer-no" type="button" onClick={decline} disabled={starting}>
                No thanks{offer === "full" ? ", just my Protocol" : ""}
              </button>
            </section>
          )}

          <div className="next">
            <div className="eyebrow">{view === "ready" ? "Good to know" : "What happens now"}</div>
            <ol>
              {next[view].map((text, i) => (
                <li key={text}>
                  <span aria-hidden="true">0{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
          </div>

          <p className="muted">
            Can&apos;t find the email? Check your spam folder. If your Protocol hasn&apos;t arrived within the hour,
            write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a> and we&apos;ll sort it out right away.
          </p>

          {sessionId && <p className="muted ref">Order reference: {sessionId}</p>}

          <Link href="/" className="link">
            ← Back to home
          </Link>
        </div>
      </main>
    </>
  );
}
