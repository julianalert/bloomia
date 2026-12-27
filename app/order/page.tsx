"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { Icon, Stamp, Stars } from "@/components/icons";
import { Bloom } from "@/components/illustrations";
import { FunnelHeader } from "@/components/site";
import { track } from "@/lib/track";
import "./order.css";

const inside: { icon: string; title: string; desc: string; badge: string }[] = [
  {
    icon: "body",
    title: "What’s happening in your body",
    desc: "Your hormonal mechanisms — explained clearly for your stage",
    badge: "Personalised",
  },
  { icon: "nutrition", title: "Nutrition Protocol", desc: "Calibrated to your diet & symptom triggers", badge: "6-week plan" },
  {
    icon: "sleep",
    title: "Sleep Rescue Plan",
    desc: "Built for your specific wake pattern — not generic insomnia",
    badge: "Priority focus",
  },
  {
    icon: "movement",
    title: "Movement Strategy",
    desc: "Why your current routine may be working against you — and what to do instead",
    badge: "Adapted",
  },
  {
    icon: "supplements",
    title: "Supplement Stack",
    desc: "Evidence-based, prioritised for your symptoms with dosing & timing",
    badge: "Prioritised",
  },
  {
    icon: "brief",
    title: "Your Doctor’s Brief",
    desc: "Print it. Take it to your appointment. Know exactly what to ask for.",
    badge: "Print-ready",
  },
];

const includes = [
  "20+ page personalised Protocol PDF",
  "Nutrition plan for your symptom triggers",
  "Sleep rescue protocol for your pattern",
  "Movement strategy for your stage",
  "Prioritised supplement stack with dosing",
  "Doctor’s brief — print & take to your GP",
  "Delivered to your inbox within 24 hours",
];

export default function OrderPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(sessionStorage.getItem("intakeName") || "");
    setEmail(sessionStorage.getItem("intakeEmail") || "");

    // A link from one of our emails carries the order id; the assessment keeps it in sessionStorage
    const linked = new URLSearchParams(window.location.search).get("id");
    track("order_viewed", { order_id: sessionStorage.getItem("orderId") ?? linked, meta: { from_email: Boolean(linked) } });

    document.querySelectorAll(".reveal").forEach((el, i) => {
      setTimeout(() => el.classList.add("visible"), 100 + i * 80);
    });
  }, []);

  async function handleCheckout() {
    setError(null);
    let orderId: string | null = sessionStorage.getItem("orderId");
    if (!orderId) {
      const params = new URLSearchParams(window.location.search);
      orderId = params.get("id");
    }
    if (!orderId) {
      setError("We couldn't find your assessment. Please start again.");
      return;
    }
    setLoading(true);
    track("checkout_started", { order_id: orderId });
    try {
      const res = await fetch("/api/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const json = await res.json();
      if (!res.ok || !json.url) throw new Error(json.error || "checkout failed");
      window.location.href = json.url;
    } catch {
      setError("Something went wrong starting checkout. Please try again.");
      setLoading(false);
    }
  }

  const heading = name ? `One last step, ${name}.` : "One last step.";
  const deliveryEmail = email || "your inbox";
  const summaryName = name ? `${name}’s` : "Your";

  return (
    <>
      <FunnelHeader>
        <span className="ok">
          <Icon name="check" strokeWidth={2.4} /> Assessment complete
        </span>
        <span className="sep">·</span>
        <span className="extra">Step 2 of 2</span>
      </FunnelHeader>

      <main className="flow order">
        <div className="frame">
          <div className="order-head">
            <div className="completion-badge reveal">
              <div className="badge-dot" />
              <span className="badge-text">Your Protocol is ready to generate</span>
            </div>
            <div className="reveal">
              <h1>
                {heading}
                <br />
                Then it&apos;s <em>all yours.</em>
              </h1>
              <p>
                You&apos;ve answered everything we need. Your personalised Protocol is queued and will be generated the
                moment your order is confirmed.
              </p>
            </div>
          </div>

          <div className="workgrid">
            <div className="col-left">
              <div className="samplebg tint-3 reveal">
                <Bloom />
                <div className="paper summary">
                  <div className="paperhead">
                    <span className="brand tiny">
                      <img alt="" src="/favicon.svg" />
                      bloomia
                    </span>
                    BL-2026-00847
                  </div>
                  <h3>
                    {summaryName} Menopause <em>Protocol</em>
                  </h3>
                  <div className="summary-sub">Generated from your personal assessment</div>
                  <div className="label">Your symptom fingerprint</div>
                  <div className="fp-bars-row">
                    {[80, 100, 88, 60, 52, 70, 44, 36, 64, 28, 48, 32].map((h, i) => (
                      <div className="fp-b" key={i} style={{ height: `${h}%` }} />
                    ))}
                  </div>
                  <div className="label">Your Protocol will focus on</div>
                  <div className="focus-tags">
                    <span className="focus-tag">Hot flashes &amp; night sweats</span>
                    <span className="focus-tag">Sleep disruption</span>
                    <span className="focus-tag">Belly weight</span>
                    <span className="focus-tag sage-tag">Anxiety</span>
                    <span className="focus-tag sage-tag">Fatigue</span>
                  </div>
                </div>
              </div>

              <div className="panel inside reveal">
                <div className="inside-head">
                  <h3>What&apos;s inside your Protocol</h3>
                  <span className="inside-count">20+ pages</span>
                </div>
                <div>
                  {inside.map((row, i) => (
                    <div className="inside-row" key={row.title}>
                      <Stamp name={row.icon} tone={i} />
                      <div>
                        <div className="inside-row-title">{row.title}</div>
                        <div className="inside-row-desc">{row.desc}</div>
                      </div>
                      <span className="inside-row-badge">{row.badge}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="panel delivery reveal">
                <h3>What happens next</h3>
                <div>
                  <div className="delivery-step">
                    <div className="ds-dot now">
                      <Icon name="check" strokeWidth={2.4} />
                    </div>
                    <div>
                      <div className="ds-time highlight">Right now</div>
                      <div className="ds-title">Assessment complete</div>
                      <div className="ds-desc">Your answers are saved and ready for generation.</div>
                    </div>
                  </div>
                  <div className="delivery-step">
                    <div className="ds-dot next">2</div>
                    <div>
                      <div className="ds-time">After payment</div>
                      <div className="ds-title">Protocol generation begins</div>
                      <div className="ds-desc">
                        Your answers are processed and your personalised document is built. Usually takes a few minutes.
                      </div>
                    </div>
                  </div>
                  <div className="delivery-step">
                    <div className="ds-dot future">3</div>
                    <div>
                      <div className="ds-time">Within 24 hours</div>
                      <div className="ds-title">Delivered to your inbox</div>
                      <div className="ds-desc">
                        Your Protocol arrives as a PDF at {deliveryEmail}. Print it, save it, read it at your own pace.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <blockquote className="mini-testi reveal">
                <Stars />
                <p>
                  &quot;I almost didn&apos;t go through with it. I&apos;m so glad I did — it was the first time anything
                  felt written for me, not for some average version of a menopausal woman.&quot;
                </p>
                <cite>
                  <strong>Claire, 52</strong> · Late perimenopause · UK
                </cite>
              </blockquote>
            </div>

            <div className="col-right">
              <div className="panel offer reveal">
                <div className="eyebrow">Your Menopause Management Protocol</div>
                <div className="order-price-row">
                  <span className="order-amount">
                    <sup>$</sup>27
                  </span>
                  <span className="order-was">$97</span>
                </div>
                <div className="order-price-note">One-time payment · No subscription</div>
                <div className="order-launch-badge">
                  <span className="order-launch-dot" />
                  Launch price — ends soon
                </div>
                <ul className="checklist">
                  {includes.map((t) => (
                    <li key={t}>
                      <Icon name="check" />
                      {t}
                    </li>
                  ))}
                </ul>
                <hr />
                <p className="compare">
                  A session with a menopause specialist costs <strong>$200–$400</strong>. A functional nutritionist,
                  another <strong>$150–$300</strong>. Your Protocol covers both — for $27.
                </p>
                {error && (
                  <p className="order-err notice" role="alert">
                    {error}
                  </p>
                )}
                <button className={"main wide" + (loading ? " loading" : "")} onClick={handleCheckout} disabled={loading}>
                  {loading ? (
                    <>
                      <span className="spin" style={{ display: "inline-flex" }}>
                        <Icon name="spinner" strokeWidth={2.4} />
                      </span>
                      Redirecting to Stripe…
                    </>
                  ) : (
                    <>
                      <Icon name="card" />
                      Complete my order — $27
                    </>
                  )}
                </button>
                <div className="card-logos">
                  <span className="card-logo visa">Visa</span>
                  <span className="card-logo mc">MC</span>
                  <span className="card-logo amex">Amex</span>
                </div>
                <div className="trust-signals">
                  <div className="trust-sig">
                    <Icon name="lock" />
                    Secured by Stripe · SSL encrypted
                  </div>
                  <div className="trust-sig">
                    <Icon name="mail" />
                    Sent instantly to your inbox
                  </div>
                  <div className="trust-sig">
                    <Icon name="ban" />
                    No subscription — ever
                  </div>
                  <div className="trust-sig">
                    <Icon name="shield" />
                    Your data is private &amp; never shared
                  </div>
                </div>
                <hr />
                <div className="order-guarantee">
                  <Icon name="refund" />
                  <div>
                    <div className="og-title">30-day money-back guarantee</div>
                    <div className="og-desc">
                      If the Protocol doesn&apos;t help, email us within 30 days for a full refund. No questions asked.
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="page-footer reveal">
            Bloomia provides evidence-informed lifestyle and wellness guidance. It is not a substitute for medical
            advice. <a href="/privacy">Privacy policy</a> · <a href="#">Terms</a>
          </div>
        </div>
      </main>
    </>
  );
}
