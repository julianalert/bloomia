"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { IntakeData } from "@/types/intake";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import {
  FINAL_STEP,
  SCREENS,
  priorityLabel,
  screensFor,
  stepOf,
  symptomLabel,
  withDerived,
  type QuizOption,
  type QuizScreen,
} from "@/lib/quiz";
import { track } from "@/lib/track";
import "./assessment.css";

// The assessment: one question per screen. Tapping an answer moves on by
// itself; the action bar is for multiple choice, typed answers and going back.

const SAVED_KEY = "bloomia_quiz";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// How long a tapped answer stays highlighted before the next question appears
const ADVANCE_DELAY_MS = 240;

interface Saved {
  data: IntakeData;
  current: string;
  maxStep: number;
}

function loadSaved(): Saved | null {
  try {
    const raw = sessionStorage.getItem(SAVED_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<Saved>) : null;
    if (!saved || typeof saved.current !== "string" || !saved.data || typeof saved.data !== "object") return null;
    return { data: saved.data, current: saved.current, maxStep: typeof saved.maxStep === "number" ? saved.maxStep : 0 };
  } catch {
    return null;
  }
}

/** Create the order on the first save, merge into it afterwards. */
async function saveToServer(stepData: IntakeData, currentStep: number): Promise<void> {
  const orderId = sessionStorage.getItem("orderId");
  if (!orderId) {
    const res = await fetch("/api/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stepData, currentStep }),
    });
    if (!res.ok) throw new Error("create-order failed");
    const { orderId: newId } = await res.json();
    sessionStorage.setItem("orderId", newId);
  } else {
    const res = await fetch("/api/update-intake", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, stepData, currentStep }),
    });
    if (!res.ok) throw new Error("update-intake failed");
  }
}

export default function AssessmentPage() {
  const router = useRouter();
  const [data, setData] = useState<IntakeData>({});
  const [current, setCurrent] = useState<string>(SCREENS[0].key);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);

  // Highest funnel step already completed: it only ever moves forward, so going
  // back to change an answer doesn't make the funnel think she never got further
  const maxStep = useRef(0);
  // Set between a tap on an answer and the next question, so a double tap can't skip one
  const advancing = useRef(false);
  // Saves run one after another, so the order exists before anything merges into it
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const shownAt = useRef(Date.now());
  const opened = useRef(false);

  // ── Resume (same tab) and "opened" ────────────────────────────────────────
  useEffect(() => {
    if (opened.current) return; // React StrictMode runs effects twice in dev
    opened.current = true;

    const saved = loadSaved();
    if (saved) {
      maxStep.current = saved.maxStep;
      setData(saved.data);
      if (screensFor(saved.data).some((s) => s.key === saved.current)) setCurrent(saved.current);
    }
    setReady(true);
    track("quiz_opened", { meta: { resumed: Boolean(saved), resumed_step: saved?.maxStep } });
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(SAVED_KEY, JSON.stringify({ data, current, maxStep: maxStep.current }));
    } catch {
      /* private mode / storage full: resume just won't be available */
    }
  }, [ready, data, current]);

  useEffect(() => {
    if (!ready) return;
    shownAt.current = Date.now(); // for the seconds reported with step_completed
  }, [ready, current]);

  const screens = screensFor(data);
  const index = Math.max(0, screens.findIndex((s) => s.key === current));
  const screen = screens[index];
  const value = data[screen.key];

  const options: QuizOption[] = screen.fromSymptoms
    ? (data.symptoms ?? []).map((v) => ({ v, l: symptomLabel(v) }))
    : screen.options ?? [];

  // ── Saving and moving on ──────────────────────────────────────────────────

  /** What a finished screen reports: chosen options only, never typed text */
  const reportStep = useCallback((left: QuizScreen, d: IntakeData) => {
    const answer = d[left.key];
    const choice = left.kind === "single" || left.kind === "multi";
    track("step_completed", {
      step: stepOf(left.key),
      step_key: left.key,
      answer: choice ? (answer as string | string[] | undefined) : undefined,
      meta: { seconds: Math.round((Date.now() - shownAt.current) / 1000) },
    });
  }, []);

  /** Leave `fromKey` for the next screen, given the answers as they are now */
  const advance = useCallback(
    (fromKey: string, d: IntakeData) => {
      const list = screensFor(d);
      const at = list.findIndex((s) => s.key === fromKey);
      const next = list[at + 1];
      if (at < 0 || !next) return;

      maxStep.current = Math.max(maxStep.current, stepOf(fromKey));
      const step = maxStep.current;
      const stored = withDerived(d);
      // Background save: never blocks and never shows a spinner. The last screen
      // saves everything again and waits for it, so a lost save here is repaired.
      saveQueue.current = saveQueue.current.then(() => saveToServer(stored, step)).catch(() => {});
      reportStep(list[at], d);

      setError(null);
      setCurrent(next.key);
      window.scrollTo({ top: 0 });
    },
    [reportStep]
  );

  // ── Answering ─────────────────────────────────────────────────────────────

  function pickSingle(option: QuizOption) {
    if (advancing.current) return;
    const next = { ...data, [screen.key]: option.v } as IntakeData;
    setData(next);
    setError(null);
    advancing.current = true;
    const key = screen.key;
    setTimeout(() => {
      advancing.current = false;
      advance(key, next);
    }, ADVANCE_DELAY_MS);
  }

  function toggleMulti(option: QuizOption) {
    const { key, max } = screen;
    const exclusive = new Set(options.filter((o) => o.exclusive).map((o) => o.v));
    // From the latest answers, so two quick taps both count
    setData((d) => {
      const had = (d[key] as string[] | undefined) ?? [];
      let picked: string[];
      if (had.includes(option.v)) picked = had.filter((v) => v !== option.v);
      else if (option.exclusive) picked = [option.v];
      else {
        picked = [...had.filter((v) => !exclusive.has(v)), option.v];
        // Past the limit, the new pick takes the place of the oldest one
        if (max && picked.length > max) picked = picked.slice(-max);
      }
      return { ...d, [key]: picked };
    });
    setError(null);
  }

  function setTyped(text: string) {
    const next = screen.kind === "number" ? (text ? Number(text) : undefined) : text;
    const { key } = screen;
    setData((d) => ({ ...d, [key]: next }));
    setError(null);
  }

  // ── Checking ──────────────────────────────────────────────────────────────

  function problem(): string | null {
    switch (screen.kind) {
      case "single":
        return options.some((o) => o.v === value) ? null : "Please choose one.";
      case "multi":
        return ((value as string[] | undefined) ?? []).length ? null : "Please pick at least one.";
      case "number": {
        const age = Number(value);
        return Number.isInteger(age) && age >= 18 && age <= 100 ? null : "Please enter your age.";
      }
      case "text":
        return String(value ?? "").trim() ? null : "Please enter your first name.";
      case "email":
        return EMAIL_REGEX.test(String(value ?? "").trim()) ? null : "Please enter a valid email address.";
    }
  }

  async function submit() {
    const full = withDerived({
      ...data,
      name: String(data.name ?? "").trim(),
      email: String(data.email ?? "").trim(),
    });
    setSaving(true);
    try {
      // Everything again, not just the email: earlier screens saved in the
      // background and one of them may have been lost.
      await saveQueue.current;
      await saveToServer(full, FINAL_STEP);
    } catch {
      setError("Something went wrong saving your answers. Please try again.");
      setSaving(false);
      return;
    }

    maxStep.current = FINAL_STEP;
    reportStep(screen, full);
    track("quiz_completed", {
      meta: { symptom_count: (full.symptoms ?? []).length, goal_count: (full.goals ?? []).length, stage: full.stage },
    });
    sessionStorage.setItem("intakeName", full.name ?? "");
    sessionStorage.setItem("intakeEmail", full.email ?? "");
    // Her result is the top of the order page: one page, one click less
    router.push("/order");
  }

  async function goNext() {
    if (advancing.current || saving) return;
    const issue = problem();
    if (issue) {
      setError(issue);
      return;
    }
    if (screen.kind === "email") await submit();
    else advance(screen.key, data);
  }

  function goBack() {
    if (index === 0 || saving) return;
    setError(null);
    setCurrent(screens[index - 1].key);
    window.scrollTo({ top: 0 });
  }

  // ── Page ──────────────────────────────────────────────────────────────────

  // Until the symptoms are in, we don't know whether the "which one is worst"
  // question applies. Count it, so the total doesn't grow after the first answer.
  const total = index === 0 ? SCREENS.length : screens.length;
  const titleId = `quiz-title-${screen.key}`;
  const typed = screen.kind === "number" || screen.kind === "text" || screen.kind === "email";
  const answered = screen.kind === "single" && options.some((o) => o.v === value);
  // A single-choice screen moves on with the tap; Continue is only there once
  // she has come back to a question that already has its answer
  const showContinue = screen.kind !== "single" || answered;
  const firstName = String(data.name ?? "").trim();
  const title =
    screen.kind === "email" && firstName ? `Where should we send your plan, ${firstName}?` : screen.title;

  // Right after she has chosen it, her priority is said back to her
  const priority = screen.key === "duration" ? priorityLabel(data) : undefined;
  const kicker = priority ? `Your priority: ${priority}` : screen.kicker;

  return (
    <div className="quiz">
      <FunnelHeader>
        {index + 1} of {total}
      </FunnelHeader>

      <div
        className="quiz-progress"
        role="progressbar"
        aria-label="Assessment progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index + 1}
      >
        <span style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>

      <main className="quiz-main">
        <div className="quiz-card" key={screen.key}>
          {kicker && <p className="quiz-kicker">{kicker}</p>}
          {screen.intro && <p className="quiz-intro">{screen.intro}</p>}
          <h1 id={titleId}>{title}</h1>
          {screen.sub && <p className="quiz-sub">{screen.sub}</p>}

          {screen.kind === "single" && (
            <div className="choices" role="radiogroup" aria-labelledby={titleId}>
              {options.map((option) => {
                const on = value === option.v;
                return (
                  <button
                    key={option.v}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`choice ${on ? "on" : ""}`}
                    onClick={() => pickSingle(option)}
                  >
                    <span className="mark" aria-hidden="true" />
                    <span>{option.l}</span>
                  </button>
                );
              })}
            </div>
          )}

          {screen.kind === "multi" && (
            <div className={`choices ${screen.twoCol ? "two" : ""}`} role="group" aria-labelledby={titleId}>
              {options.map((option) => {
                const on = ((value as string[] | undefined) ?? []).includes(option.v);
                return (
                  <button
                    key={option.v}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={`choice multi ${on ? "on" : ""}`}
                    onClick={() => toggleMulti(option)}
                  >
                    <span className="mark" aria-hidden="true" />
                    <span>{option.l}</span>
                  </button>
                );
              })}
            </div>
          )}

          {typed && (
            <input
              className="quiz-input"
              // One field per screen: the keyboard opens with the question
              autoFocus
              type={screen.kind === "email" ? "email" : "text"}
              inputMode={screen.kind === "number" ? "numeric" : screen.kind === "email" ? "email" : "text"}
              pattern={screen.kind === "number" ? "[0-9]*" : undefined}
              maxLength={screen.kind === "number" ? 3 : 120}
              autoComplete={screen.kind === "email" ? "email" : screen.kind === "text" ? "given-name" : "off"}
              autoCapitalize={screen.kind === "text" ? "words" : "none"}
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint={screen.kind === "email" ? "go" : "next"}
              placeholder={screen.placeholder}
              aria-labelledby={titleId}
              value={value === undefined ? "" : String(value)}
              onChange={(e) =>
                setTyped(screen.kind === "number" ? e.target.value.replace(/\D/g, "") : e.target.value)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter") goNext();
              }}
            />
          )}

          {error && (
            <p className="quiz-error" role="alert">
              {error}
            </p>
          )}

          {screen.kind === "email" && (
            <p className="quiz-note">
              <Icon name="lock" />
              Your answers stay private. We&rsquo;ll email you about your plan, and you can unsubscribe any
              time.
            </p>
          )}
        </div>
      </main>

      <div className="quiz-actions">
        <div>
          {index > 0 ? (
            <button className="ghost" type="button" onClick={goBack} disabled={saving}>
              <Icon name="back" /> Back
            </button>
          ) : (
            <span />
          )}
          {showContinue && (
            <button className="main" type="button" onClick={goNext} disabled={saving}>
              {saving ? "Saving…" : screen.kind === "email" ? "See my result" : "Continue"}
              {!saving && <Icon name="arrow" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
