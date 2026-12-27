"use client";

// Review and pay. The page's structure follows the order page of PawCraft (goodpup/app/order),
// which is known to convert: a progress strip, a short hero, what is inside the Protocol read
// from her own answers, a summary of those answers, and the order box. On a phone it is one
// column in selling order (what she gets, then the price), with a pay bar fixed to the bottom.
//
// The page starts from her problem, in the words she picked in the assessment, before it says
// anything about the product: the symptom that disrupts her most leads the hero, the list and
// the summary. Every personalised line describes something the Protocol really adapts to
// (lib/buildProtocolPrompt.ts, lib/renderProtocol.ts) and none promises a result, so the page
// says nothing she does not get. PawCraft's testimonial and clips have no counterpart here yet.
//
// The two add-ons (lib/offers.ts) sit inside the order box, just above the total, so she sees
// them before the pay button on a phone too. Nothing is ticked for her.

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon, Stamp } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import { ADDONS, ADDON_IDS, PROTOCOL, dollars, isAddonId, type AddonId } from "@/lib/offers";
import { SCREENS } from "@/lib/quiz";
import { track } from "@/lib/track";
import type { IntakeData } from "@/types/intake";
import "./order.css";

/** Where the assessment keeps her answers (app/assessment/page.tsx) */
const SAVED_KEY = "bloomia_quiz";

const LIST_PRICE = "$97";
const DISCOUNT = "−$70";

/** "a", "a and b", "a, b and c" */
function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The label the assessment showed for an answer */
function labelOf(key: keyof IntakeData, value: string | undefined): string {
  if (!value) return "";
  const screen = SCREENS.find((s) => s.key === (key === "worst_symptom" ? "symptoms" : key));
  const option = screen?.options?.find((o) => o.v === value);
  return option?.short ?? option?.l ?? "";
}

const labelsOf = (key: keyof IntakeData, values: string[] | undefined): string[] =>
  (values ?? []).map((v) => labelOf(key, v)).filter(Boolean);

// ── Her problem, in her terms ──
// For each symptom: how it reads after "your plan for", and the question she is asking herself.

const PROBLEMS: Record<string, { phrase: string; why: string }> = {
  hot_flashes: { phrase: "the hot flashes", why: "Why the hot flashes keep coming" },
  night_sweats: { phrase: "the night sweats", why: "Why you wake up drenched" },
  sleep: { phrase: "the 3am wake-ups", why: "Why you wake at 3am" },
  fatigue: { phrase: "the exhaustion", why: "Why you are so exhausted" },
  weight: { phrase: "the belly weight", why: "Why the belly weight won’t shift" },
  brain_fog: { phrase: "the brain fog", why: "Why your mind feels foggy" },
  anxiety: { phrase: "the anxiety", why: "Why the anxiety came out of nowhere" },
  mood: { phrase: "the irritability", why: "Why you snap when you don’t mean to" },
  low_mood: { phrase: "the low mood", why: "Why your mood has dropped" },
  joint_pain: { phrase: "the aching joints", why: "Why your joints ache" },
  libido: { phrase: "the low libido", why: "Why your desire has changed" },
  vaginal: { phrase: "the vaginal dryness", why: "Why sex and comfort have changed" },
  palpitations: { phrase: "the palpitations", why: "Why your heart races" },
  skin_hair: { phrase: "the skin and hair changes", why: "Why your skin and hair are changing" },
};

/** The section of the Protocol that speaks most directly to a symptom */
const SECTION_FOR: Record<string, string> = {
  sleep: "sleep",
  night_sweats: "sleep",
  fatigue: "sleep",
  weight: "nutrition",
  joint_pain: "movement",
};

const STAGE_PHRASES: Record<string, string> = {
  peri_early: "early perimenopause",
  peri_late: "late perimenopause",
  menopause: "menopause",
  post: "postmenopause",
};

const DURATION_PHRASES: Record<string, string> = {
  lt6mo: "for the past few months",
  "6_12": "for the best part of a year",
  "1_3yr": "for more than a year",
  "3plus": "for more than three years",
};

const DIET_PHRASES: Record<string, string> = {
  omni: "the way you already eat",
  med: "a Mediterranean way of eating",
  pesc: "a pescatarian diet",
  veg: "a vegetarian diet",
  vegan: "a vegan diet",
  lowcarb: "a low-carb way of eating",
};

const WAKE_PHRASES: Record<string, string> = {
  "1–2 times": "once or twice a night",
  "3–4 times": "three or four times a night",
  "More than 4": "more than four times a night",
};

const ACTIVITY_PHRASES: Record<string, string> = {
  sed: "mostly sitting",
  light: "occasional walks",
  mod: "exercise two or three times a week",
  active: "exercise four or five times a week",
  very: "exercise every day",
};

const CONDITION_PHRASES: Record<string, string> = {
  breast_cancer: "your history of breast cancer",
  thyroid: "your thyroid condition",
  cardio: "cardiovascular disease",
  diabetes: "diabetes or insulin resistance",
  osteo: "osteoporosis",
};

/** The symptom she said disrupts her most, or her only one. */
function worstOf(data: IntakeData): string | undefined {
  const symptoms = data.symptoms ?? [];
  const worst = data.worst_symptom ?? (symptoms.length === 1 ? symptoms[0] : undefined);
  return worst && PROBLEMS[worst] ? worst : undefined;
}

interface InsideItem {
  id: string;
  icon: string;
  title: string;
  body: string;
}

/**
 * The six sections of the Protocol, each described from her answers where she gave one. The
 * explanation of her worst symptom comes first, then the section that deals with it.
 */
function insideItems(data: IntakeData): InsideItem[] {
  const worst = worstOf(data);
  // Her worst symptom first, then the others in the order she picked them
  const symptoms = [...(worst ? [worst] : []), ...(data.symptoms ?? []).filter((s) => s !== worst)]
    .map((s) => PROBLEMS[s]?.phrase.replace(/^the /, ""))
    .filter(Boolean);
  const shownSymptoms = symptoms.length > 3 ? [...symptoms.slice(0, 3), "other symptoms"] : symptoms;
  const stage = STAGE_PHRASES[data.stage ?? ""];
  const diet = DIET_PHRASES[data.diet ?? ""];
  const wake = WAKE_PHRASES[data.wake_freq ?? ""];
  const activity = ACTIVITY_PHRASES[data.activity ?? ""];
  const conditions = data.conditions ?? [];
  const onHrt = data.hrt === "prescribed" || data.hrt === "bioidentical";
  const noted = [
    ...conditions.map((c) => CONDITION_PHRASES[c]).filter(Boolean),
    ...(onHrt ? ["hormone therapy"] : []),
  ];

  const why: InsideItem = {
    id: "why",
    icon: "body",
    title: worst ? PROBLEMS[worst].why : "What’s happening in your body",
    body: shownSymptoms.length
      ? `What is behind your ${joinList(shownSymptoms)}${stage ? ` in ${stage}` : ""}${symptoms.length > 1 ? ", and why they show up together" : ""}. In plain language.`
      : "Your hormonal mechanisms, explained clearly for your stage.",
  };

  const sections: InsideItem[] = [
    {
      id: "sleep",
      icon: "sleep",
      title: wake ? `A sleep plan for waking ${wake}` : "A plan to protect your sleep",
      body: "Four steps built for hormonal sleep disruption, not generic sleep advice, in the order to take them up.",
    },
    {
      id: "nutrition",
      icon: "nutrition",
      title: "Eating for your symptoms, not another diet",
      body: diet
        ? `Six food groups chosen for what you’re dealing with, built around ${diet}, and the one change most likely to help.`
        : "Six food groups chosen for what you’re dealing with, and the one change most likely to help.",
    },
    {
      id: "movement",
      icon: "movement",
      title: "Movement that starts where you are",
      body: activity
        ? `Four priorities that start from your week as it is now: ${activity}.`
        : "Four priorities for exercising with your hormones, not against them.",
    },
    {
      id: "supplements",
      icon: "supplements",
      title: "The truth about supplements",
      body: `What the research supports, what it doesn’t, and what to check first${noted.length ? `, with a note for you on ${joinList(noted)}` : ""}. No doses, nothing to buy.`,
    },
    {
      id: "brief",
      icon: "brief",
      title: "A brief so your doctor hears you",
      body: `Your symptoms summarized, tests worth requesting and questions to ask${conditions.includes("breast_cancer") ? " about non-hormonal options" : ", including about HRT"}. Print it and take it to your appointment.`,
    },
  ];

  const first = worst ? SECTION_FOR[worst] : undefined;
  return [why, ...sections.filter((s) => s.id === first), ...sections.filter((s) => s.id !== first)];
}

interface SummaryRow {
  key: string;
  value?: string;
  tags?: string[];
}

/** What she told us, as the assessment worded it. Empty when her answers are not on this device. */
function summaryRows(data: IntakeData, name: string): SummaryRow[] {
  const worst = worstOf(data);
  const others = (data.symptoms ?? []).filter((s) => s !== worst);
  const rows: SummaryRow[] = [
    { key: "Disrupts you most", value: labelOf("worst_symptom", worst) },
    { key: worst ? "Also dealing with" : "Dealing with", tags: labelsOf("symptoms", others) },
    { key: "For how long", value: labelOf("duration", data.duration) },
    { key: "Your periods", value: labelOf("stage", data.stage) },
    { key: "Night waking", value: labelOf("wake_freq", data.wake_freq) },
    { key: "Hormone therapy", value: labelOf("hrt", data.hrt) },
    { key: "Diet", value: labelOf("diet", data.diet) },
    { key: "Activity", value: labelOf("activity", data.activity) },
    { key: "What you want most", tags: labelsOf("goals", data.goals) },
    { key: "Prepared for", value: [name, data.age ? String(data.age) : ""].filter(Boolean).join(", ") },
  ];
  return rows.filter((row) => row.value || row.tags?.length);
}

/**
 * What her answers are consistent with, given her periods and age. Says "can" and "fits",
 * never that she has it. Every sentence is written here and chosen by her answers: nothing
 * is generated or scored, and none of it is a diagnosis. This was the free result page; it
 * now opens the order page, so she reads it and can act on it without another click.
 */
function reading(data: IntakeData): { headline: string; body: string } {
  const age = Number(data.age) || 0;
  if (age && age < 35 && (data.stage === "regular" || data.stage === "unsure" || data.stage === "peri_early")) {
    return {
      headline: "This deserves a proper look.",
      body: `At ${age}, perimenopause is less likely, though it does happen. What you describe is real either way, and several other things can cause it, so it is worth taking to a doctor instead of waiting it out.`,
    };
  }
  switch (data.stage) {
    case "regular":
      return {
        headline: "This can start while your periods are still regular.",
        body: "What you describe fits the earliest hormone changes of perimenopause, which often begin years before periods change. It has other common causes too, so it is worth ruling those out as well.",
      };
    case "peri_early":
      return {
        headline: "This fits early perimenopause.",
        body: "Periods that are changing, together with what you describe, fit the usual pattern of early perimenopause: hormone levels start to swing from one cycle to the next, and how you feel swings with them.",
      };
    case "peri_late":
      return {
        headline: "This fits late perimenopause.",
        body: "Skipped periods, together with what you describe, fit the usual pattern of late perimenopause, the stretch before periods stop. For many women it is the hardest part.",
      };
    case "menopause":
    case "post":
      return {
        headline: "This is common after periods stop.",
        body: "What you describe is common in the years after the last period, and it does not always fade on its own. It is not something you have to put up with.",
      };
    default:
      return {
        headline: "This is common in the hormone changes of midlife.",
        body: "Without a period pattern to go on, your stage cannot be read from the outside. What you describe is still common as hormones change, and a doctor can help place it.",
      };
  }
}

const FACTS: [string, string][] = [
  [
    "A blood test can’t settle it.",
    "Hormone levels swing from day to day, so a single test cannot confirm or rule out perimenopause. Doctors mainly go by your symptoms and your periods.",
  ],
  [
    "Other causes are worth ruling out.",
    "A thyroid problem, low iron and depression can all feel like this, and each has its own treatment. A doctor can check for them.",
  ],
  [
    "You do not have to wait it out.",
    "Treatments exist, and so do changes to how you eat, sleep and move that are specific to this stage.",
  ],
];

export default function OrderPage() {
  const [name, setName] = useState("");
  const [data, setData] = useState<IntakeData>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addons, setAddons] = useState<AddonId[]>([]);
  // She has already paid for this order (an old email link): nothing to buy here
  const [paid, setPaid] = useState(false);

  const toggleAddon = (id: AddonId) =>
    setAddons((picked) => (picked.includes(id) ? picked.filter((a) => a !== id) : [...picked, id]));

  useEffect(() => {
    setName((sessionStorage.getItem("intakeName") || "").trim());
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVED_KEY) || "null");
      if (saved?.data && typeof saved.data === "object") setData(saved.data as IntakeData);
    } catch {
      /* no answers on this device (a link from an email): the page stays general */
    }

    // A link from one of our emails carries the order id; the assessment keeps it in sessionStorage
    const linked = new URLSearchParams(window.location.search).get("id");
    // A discount code on the link is kept for the payment step, and for anything added after it
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) sessionStorage.setItem("bloomia_code", code);
    // A link from a cart email re-ticks the add-ons she had chosen before she left the payment page
    const ticked = (new URLSearchParams(window.location.search).get("addons") ?? "").split(",").filter(isAddonId);
    if (ticked.length) setAddons(Array.from(new Set(ticked)));
    track("order_viewed", { order_id: linked ?? sessionStorage.getItem("orderId"), meta: { from_email: Boolean(linked) } });

    // Her link is her order, on any device: the page is filled in from the assessment saved
    // on the server. Her phone has none of what her laptop kept, and may hold another one.
    if (!linked) return;
    const sameOrder = sessionStorage.getItem("orderId") === linked;
    sessionStorage.setItem("orderId", linked);
    let left = false;
    fetch("/api/order-intake", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: linked }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((saved: { name?: string; data?: IntakeData; paid?: boolean } | null) => {
        if (left || !saved) return;
        if (saved.data && typeof saved.data === "object") {
          setData(saved.data);
          // Kept for the next pages, unless this browser already holds this same assessment
          if (!sameOrder || !sessionStorage.getItem(SAVED_KEY)) {
            sessionStorage.setItem(SAVED_KEY, JSON.stringify({ data: saved.data }));
          }
        }
        if (saved.name) {
          setName(saved.name);
          sessionStorage.setItem("intakeName", saved.name);
        }
        if (saved.paid) setPaid(true);
      })
      .catch(() => {
        /* offline or not found: the page stays general, and paying still works from the link */
      });
    return () => {
      left = true;
    };
  }, []);

  // Phones get a fixed pay bar; it steps aside while the main pay button is on screen
  const mainCta = useRef<HTMLButtonElement>(null);
  const [mainCtaVisible, setMainCtaVisible] = useState(false);

  useEffect(() => {
    const el = mainCta.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setMainCtaVisible(entry.isIntersecting), { threshold: 0.6 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  async function handleCheckout(source: "order_box" | "sticky_bar") {
    if (loading || paid) return;
    setError(null);
    // The order her link names comes before one this browser remembers
    const orderId: string | null =
      new URLSearchParams(window.location.search).get("id") ?? sessionStorage.getItem("orderId");
    if (!orderId) {
      setError("We couldn't find your assessment. Please start again.");
      return;
    }
    setLoading(true);
    track("checkout_started", { order_id: orderId, meta: { source, addons: addons.join(",") || "none" } });
    try {
      const res = await fetch("/api/create-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, addons, code: sessionStorage.getItem("bloomia_code") }),
      });
      const json = await res.json();
      if (res.status === 409) {
        setPaid(true);
        setLoading(false);
        return;
      }
      if (!res.ok || !json.url) throw new Error(json.error || "checkout failed");
      window.location.href = json.url;
    } catch {
      setError("Something went wrong starting checkout. Please try again.");
      setLoading(false);
    }
  }

  const worst = worstOf(data);
  const inside = insideItems(data);
  const summary = summaryRows(data, name);
  const planName = name ? `${name}’s Menopause Protocol` : "Your Menopause Protocol";
  const duration = DURATION_PHRASES[data.duration ?? ""];
  const otherCount = (data.symptoms ?? []).filter((s) => s !== worst).length;
  const total = dollars(PROTOCOL.cents + addons.reduce((sum, id) => sum + ADDONS[id].cents, 0));
  const picked = data.symptoms ?? [];
  const read = picked.length ? reading(data) : null;

  return (
    <>
      <FunnelHeader>
        <span className="secure">
          <Icon name="lock" /> Secure checkout
        </span>
      </FunnelHeader>

      {/* PROGRESS STRIP */}
      <div className="order-progress">
        <ol>
          <li className="done">
            <span className="dot">
              <Icon name="check" strokeWidth={2.6} />
            </span>
            About you
          </li>
          <li className="line done" aria-hidden="true" />
          <li className="active" aria-current="step">
            <span className="dot">2</span>
            Review &amp; pay
          </li>
          <li className="line" aria-hidden="true" />
          <li>
            <span className="dot">3</span>
            Get your Protocol
          </li>
        </ol>
      </div>

      <main className="flow order">
        <div className="order-wrap">
          {/* LEFT */}
          <div className="col-left">
            <div className="order-hero sec-hero">
              <div className="hero-tag">
                <span className="hero-tag-dot" />
                {read ? "Your result" : "Almost there"}
              </div>
              {worst ? (
                <>
                  <h1>
                    {name ? `${name}, you` : "You"} are <em>not imagining it.</em>
                  </h1>
                  <p>
                    You told us what is hardest to live with: {PROBLEMS[worst].phrase}
                    {duration ? `, ${duration}` : ""}
                    {otherCount > 0
                      ? `, along with ${otherCount === 1 ? "one other change" : `${otherCount} other changes`} that ${otherCount === 1 ? "hasn’t" : "haven’t"} felt like you`
                      : ""}
                    . Many women at this stage say they no longer feel like themselves, and you are not overreacting.
                    Here is what your answers can mean, and the plan built around them.
                  </p>
                </>
              ) : (
                <h1>
                  {name ? `${name}, your` : "Your"} Protocol is <em>one step away.</em>
                </h1>
              )}
            </div>

            {read && (
              <section className="panel sec-reading reading-card">
                <div className="eyebrow">What your answers can mean</div>
                <h2>{read.headline}</h2>
                <p>{read.body}</p>
                <p className="small">
                  This is a check of your own answers, not a test and not a diagnosis. Only a clinician can give you
                  one.
                </p>
              </section>
            )}

            <section className="panel card sec-inside">
              <header className="card-head">
                <h2>{read ? "The plan built around your answers" : "What’s inside your Protocol"}</h2>
              </header>
              <ol className="inside-list">
                {inside.map((item, i) => (
                  <li key={item.id}>
                    <Stamp name={item.icon} tone={i} />
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {read && (
              <section className="panel card sec-facts">
                <header className="card-head">
                  <h2>Three things worth knowing</h2>
                </header>
                <ol className="facts-list">
                  {FACTS.map(([title, text]) => (
                    <li key={title}>
                      <b>{title}</b>
                      <span>{text}</span>
                    </li>
                  ))}
                </ol>
                {picked.includes("palpitations") && (
                  <p className="notice facts-notice">
                    You picked a racing or pounding heart. Mention it to a doctor, and treat chest pain, breathlessness
                    or fainting as urgent.
                  </p>
                )}
              </section>
            )}

            {summary.length > 0 && (
              <section className="panel card sec-summary">
                <header className="card-head">
                  <h2>What you told us</h2>
                  <Link href="/assessment" className="card-edit">
                    Edit answers
                  </Link>
                </header>
                <dl className="summary-list">
                  {summary.map((row) => (
                    <div key={row.key} className="summary-row">
                      <dt>{row.key}</dt>
                      <dd>
                        {row.tags ? (
                          <span className="summary-tags">
                            {row.tags.map((tag) => (
                              <span key={tag}>{tag}</span>
                            ))}
                          </span>
                        ) : (
                          row.value
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>

          {/* RIGHT — ORDER BOX */}
          <div className="col-right">
            <section className="order-box" aria-label="Your order">
              <header className="order-box-head">
                <img alt="" src="/favicon.svg" width={84} height={84} />
                <div className="order-box-title">Your order</div>
                <div className="order-plan-name">{planName}</div>
              </header>

              <div className="order-box-body">
                <div className="order-line">
                  <span>Personalized Menopause Protocol</span>
                  <span>{LIST_PRICE}.00</span>
                </div>
                <div className="order-line">
                  <span>Launch discount</span>
                  <span className="green">{DISCOUNT}.00</span>
                </div>

                {addons.map((id) => (
                  <div className="order-line" key={id}>
                    <span>{ADDONS[id].name}</span>
                    <span>{dollars(ADDONS[id].cents)}.00</span>
                  </div>
                ))}

                <fieldset className="order-addons">
                  <legend>Add to your order</legend>
                  {ADDON_IDS.map((id) => {
                    const addon = ADDONS[id];
                    const on = addons.includes(id);
                    return (
                      <div key={id} className={"order-addon" + (on ? " on" : "")}>
                        <label>
                          <input type="checkbox" checked={on} onChange={() => toggleAddon(id)} disabled={loading} />
                          <span className="addon-text">
                            <span className="addon-name">
                              {addon.name} <b>+{dollars(addon.cents)}</b>
                            </span>
                            <span className="addon-pitch">{addon.pitch}</span>
                          </span>
                        </label>
                        <details>
                          <summary>See what&apos;s inside</summary>
                          <ul>
                            {addon.inside.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                          </ul>
                        </details>
                      </div>
                    );
                  })}
                </fieldset>

                <hr />

                <div className="order-total">
                  <span>Total today</span>
                  <span className="order-total-value">{total}</span>
                </div>

                {paid && (
                  <p className="notice" role="status">
                    This order is already paid. The link to your Protocol is in your inbox, in the email “your Bloomia
                    Protocol is ready”. Can’t find it? Write to hello@getbloomia.com.
                  </p>
                )}
                {error && (
                  <p className="order-err notice" role="alert">
                    {error}
                  </p>
                )}
                <button
                  ref={mainCta}
                  type="button"
                  className={"main wide" + (loading ? " loading" : "")}
                  onClick={() => handleCheckout("order_box")}
                  disabled={loading || paid}
                >
                  {loading ? (
                    <>
                      <span className="spin">
                        <Icon name="spinner" strokeWidth={2.4} />
                      </span>
                      Redirecting to secure payment…
                    </>
                  ) : (
                    <>
                      Get my Protocol <Icon name="arrow" />
                    </>
                  )}
                </button>

                <ul className="order-micro">
                  <li>
                    <Icon name="lock" />
                    Secured by Stripe · SSL encrypted
                  </li>
                  <li>
                    <Icon name="clock" />
                    Ready in minutes, on screen and by email
                  </li>
                  <li>
                    <Icon name="ban" />
                    No subscription — ever
                  </li>
                  <li>
                    <Icon name="shield" />
                    Your data is private &amp; never shared
                  </li>
                </ul>

                <div className="urgency-bar">
                  <span className="urgency-dot" />
                  <span>Launch price — ends soon. Normally {LIST_PRICE}.</span>
                </div>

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

              <footer className="order-box-foot">
                <span>
                  <Icon name="card" /> Visa / Mastercard / Amex
                </span>
                <span>
                  <Icon name="lock" /> SSL secure
                </span>
                <span>
                  <Icon name="clock" /> Ready in minutes
                </span>
              </footer>
            </section>
          </div>
        </div>

        <div className="page-footer">
          Bloomia provides evidence-informed lifestyle and wellness guidance. It is not a substitute for medical advice.{" "}
          <a href="/privacy">Privacy policy</a> · <a href="#">Terms</a>
        </div>
      </main>

      {/* MOBILE PAY BAR — hidden on desktop, and while the main pay button is in view */}
      <div className={"order-sticky" + (mainCtaVisible ? " hidden" : "")} aria-hidden={mainCtaVisible}>
        <div>
          <div className="sticky-price">
            <span className="sticky-new">{total}</span>
            <span className="sticky-old">{LIST_PRICE}</span>
          </div>
          <div className="sticky-sub">One-time payment</div>
        </div>
        <button
          type="button"
          className="main"
          onClick={() => handleCheckout("sticky_bar")}
          disabled={loading || paid}
          tabIndex={mainCtaVisible ? -1 : undefined}
        >
          {loading ? "Redirecting…" : error ? "Try again" : "Get my Protocol"} {!loading && <Icon name="arrow" />}
        </button>
      </div>
    </>
  );
}
