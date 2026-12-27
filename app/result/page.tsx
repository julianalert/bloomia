"use client";

// The free check's result: what she sees right after the assessment, before any price.
//
// It hands her answers back in three groups, says what they are consistent with given her
// periods and age, and what else is worth ruling out. Nothing here is generated or scored:
// every sentence is written below and chosen by her answers, and none of it is a diagnosis.
// The audience study (research/perimenopause-audience-study.md) is why it exists: what women
// describe wanting first is recognition, that it is real and has a name.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import { SYMPTOMS } from "@/lib/quiz";
import { PROTOCOL, dollars } from "@/lib/offers";
import { track } from "@/lib/track";
import type { IntakeData } from "@/types/intake";
import "./result.css";

const SAVED_KEY = "bloomia_quiz";

const GROUPS: { title: string; keys: string[] }[] = [
  { title: "How you feel", keys: ["mood", "anxiety", "low_mood", "brain_fog"] },
  { title: "Sleep and energy", keys: ["sleep", "night_sweats", "fatigue"] },
  { title: "Your body", keys: ["hot_flashes", "weight", "palpitations", "joint_pain", "libido", "vaginal", "skin_hair"] },
];

const shortLabel = (key: string): string => {
  const option = SYMPTOMS.find((s) => s.v === key);
  return option?.short ?? option?.l ?? key;
};

/** What her answers are consistent with. Says "can" and "fits", and never that she has it. */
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

export default function ResultPage() {
  const router = useRouter();
  const [data, setData] = useState<IntakeData | null>(null);
  const [name, setName] = useState("");

  useEffect(() => {
    let saved: IntakeData | null = null;
    try {
      const raw = JSON.parse(sessionStorage.getItem(SAVED_KEY) || "null");
      if (raw?.data && typeof raw.data === "object") saved = raw.data as IntakeData;
    } catch {
      /* handled below */
    }
    // No answers on this device (a link from an email, a new tab): the order page copes without them
    if (!saved || !(saved.symptoms ?? []).length) {
      router.replace("/order" + window.location.search);
      return;
    }
    setData(saved);
    setName((sessionStorage.getItem("intakeName") || saved.name || "").trim());
    const picked = saved.symptoms ?? [];
    track("result_viewed", {
      meta: { symptom_count: picked.length, feeling_count: picked.filter((s) => GROUPS[0].keys.includes(s)).length },
    });
  }, [router]);

  if (!data) return <div className="result-blank" />;

  const picked = data.symptoms ?? [];
  const groups = GROUPS.map((g) => ({ ...g, mine: g.keys.filter((k) => picked.includes(k)) })).filter((g) => g.mine.length);
  const feelings = groups.find((g) => g.title === GROUPS[0].title)?.mine.length ?? 0;
  const read = reading(data);

  return (
    <>
      <FunnelHeader>
        <span className="secure">Your result</span>
      </FunnelHeader>

      <main className="flow result">
        <div className="result-wrap">
          <header className="result-head">
            <div className="result-tag">
              <Icon name="check" strokeWidth={2.6} /> Check complete
            </div>
            <h1>
              {name ? `${name}, you` : "You"} are <em>not imagining it.</em>
            </h1>
            <p>
              You picked {picked.length === 1 ? "one change" : `${picked.length} changes`} that
              {picked.length === 1 ? " hasn’t" : " haven’t"} felt like you. Here is what they have in common, and what
              they can mean.
            </p>
          </header>

          <section className="panel result-card">
            <h2>What you told us</h2>
            <div className="result-groups">
              {groups.map((g) => (
                <div key={g.title} className="result-group">
                  <div className="result-group-head">
                    <b>{g.title}</b>
                    <span>
                      {g.mine.length} of {g.keys.length}
                    </span>
                  </div>
                  <div className="result-chips">
                    {g.mine.map((k) => (
                      <span key={k}>{shortLabel(k)}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {feelings >= 2 && (
              <p className="result-note">
                Much of what you picked is about how you feel, not about hot flashes. That is what women talk about
                most among themselves, and what gets written down least in a doctor’s office.
              </p>
            )}
          </section>

          <section className="panel result-card result-reading">
            <div className="eyebrow">What it can mean</div>
            <h2>{read.headline}</h2>
            <p>{read.body}</p>
            <p className="small muted">
              This is a check of your own answers, not a test and not a diagnosis. Only a clinician can give you one.
            </p>
          </section>

          <section className="panel result-card">
            <h2>Three things worth knowing</h2>
            <ol className="result-facts">
              <li>
                <b>A blood test can’t settle it.</b>
                <span>
                  Hormone levels swing from day to day, so a single test cannot confirm or rule out perimenopause.
                  Doctors mainly go by your symptoms and your periods.
                </span>
              </li>
              <li>
                <b>Other causes are worth ruling out.</b>
                <span>
                  A thyroid problem, low iron and depression can all feel like this, and each has its own treatment. A
                  doctor can check for them.
                </span>
              </li>
              <li>
                <b>You do not have to wait it out.</b>
                <span>
                  Treatments exist, and so do changes to how you eat, sleep and move that are specific to this stage.
                </span>
              </li>
            </ol>
            {picked.includes("palpitations") && (
              <p className="notice">
                You picked a racing or pounding heart. Mention it to a doctor, and treat chest pain, breathlessness or
                fainting as urgent.
              </p>
            )}
          </section>

          <section className="result-next">
            <div className="eyebrow">Your next step</div>
            <h2>A plan built around what you just told us.</h2>
            <p>
              Your Protocol explains what is behind each thing you picked, then gives you a plan for eating, sleep and
              movement, and a brief to take to your doctor. {dollars(PROTOCOL.cents)}, one payment, ready in minutes.
            </p>
            <a className="main" href="/order">
              See my plan <Icon name="arrow" />
            </a>
            <p className="small muted">Your answers are saved. No payment on the next page until you choose to.</p>
          </section>
        </div>
      </main>
    </>
  );
}
