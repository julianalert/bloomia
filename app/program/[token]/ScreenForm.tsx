"use client";

// The safety questions asked before the program starts: a yes or a no to each, all of them
// answered, then saved (app/api/program/screen) and the page loaded again.

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import type { ScreenQuestion } from "@/types/program";

export function ScreenForm({ token, questions }: { token: string; questions: ScreenQuestion[] }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unanswered = questions.filter((q) => typeof answers[q.id] !== "boolean").length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (unanswered > 0) {
      setError(
        unanswered === 1
          ? "One question still needs a yes or a no."
          : `${unanswered} questions still need a yes or a no.`
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/program/screen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers }),
      });
      const json = await res.json().catch(() => ({}));
      // 409: answered already, in another tab. Loading again shows where she is.
      if (!res.ok && res.status !== 409) throw new Error(json.error || "");
      router.refresh();
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong saving your answers. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form className="screen-form" onSubmit={submit} noValidate>
      {questions.map((q, i) => (
        <fieldset key={q.id} className="screen-q">
          <legend>
            <span className="screen-n">{i + 1}</span>
            {q.text}
          </legend>
          <div className="screen-choices">
            {([true, false] as const).map((value) => (
              <label key={String(value)} className={"screen-choice" + (answers[q.id] === value ? " on" : "")}>
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id] === value}
                  onChange={() => {
                    setAnswers((current) => ({ ...current, [q.id]: value }));
                    setError(null);
                  }}
                />
                {value ? "Yes" : "No"}
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="main wide" disabled={saving}>
        {saving ? "Saving…" : "Continue"} {!saving && <Icon name="arrow" />}
      </button>
    </form>
  );
}
