"use client";

// This morning's sleep diary: seven short answers about last night, in the order the night
// went. Checked here with the same rules the server uses (parseDiaryEntry), then saved by
// app/api/program/diary under today's date as her phone has it.

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { parseDiaryEntry } from "@/lib/sleepWindow";
import type { DiaryEntry } from "@/types/program";

type TimeKey = "inBed" | "lightsOut" | "finalWake" | "outOfBed";
type CountKey = "minutesToSleep" | "wakeCount" | "minutesAwake";

/** What is in the boxes: text, until it is checked */
type Draft = Record<TimeKey | CountKey, string>;

const draftOf = (entry?: DiaryEntry): Draft => ({
  inBed: entry?.inBed ?? "",
  lightsOut: entry?.lightsOut ?? "",
  minutesToSleep: entry ? String(entry.minutesToSleep) : "",
  wakeCount: entry ? String(entry.wakeCount) : "",
  minutesAwake: entry ? String(entry.minutesAwake) : "",
  finalWake: entry?.finalWake ?? "",
  outOfBed: entry?.outOfBed ?? "",
});

/** A whole number from a box, or NaN (which the checks then refuse) */
const count = (text: string): number => (/^\d{1,4}$/.test(text.trim()) ? Number(text.trim()) : NaN);

export function DiaryForm({
  token,
  date,
  initial,
  onSaved,
  onCancel,
}: {
  token: string;
  /** "YYYY-MM-DD": this morning */
  date: string;
  /** Today's entry, when she is changing it */
  initial?: DiaryEntry;
  onSaved: (entry: DiaryEntry) => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof Draft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setError(null);
  };

  const wokeInTheNight = count(draft.wakeCount) > 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const parsed = parseDiaryEntry({
      inBed: draft.inBed,
      lightsOut: draft.lightsOut,
      minutesToSleep: count(draft.minutesToSleep),
      wakeCount: count(draft.wakeCount),
      // No wake-ups: no minutes awake, and the question is not shown
      minutesAwake: wokeInTheNight ? count(draft.minutesAwake) : 0,
      finalWake: draft.finalWake,
      outOfBed: draft.outOfBed,
    });
    if ("error" in parsed) {
      setError(parsed.error);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/program/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, date, entry: parsed.entry }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "");
      setSaving(false);
      onSaved(parsed.entry);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong saving your diary. Please try again.");
      setSaving(false);
    }
  }

  const time = (key: TimeKey, label: string) => (
    <label className="prog-field">
      <span>{label}</span>
      <input
        type="time"
        className="prog-input"
        value={draft[key]}
        // Some browsers report seconds
        onChange={(e) => set(key, e.target.value.slice(0, 5))}
      />
    </label>
  );

  const number = (key: CountKey, label: string, unit: string) => (
    <label className="prog-field">
      <span>{label}</span>
      <span className="prog-unit">
        <input
          type="number"
          className="prog-input"
          inputMode="numeric"
          pattern="[0-9]*"
          min={0}
          step={1}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
        />
        <small>{unit}</small>
      </span>
    </label>
  );

  return (
    <form className="diary-form" onSubmit={submit} noValidate>
      <div className="diary-grid">
        {time("inBed", "Last night, what time did you get into bed?")}
        {time("lightsOut", "What time did you try to fall asleep?")}
        {number("minutesToSleep", "About how long did it take you to fall asleep?", "minutes")}
        {number("wakeCount", "How many times did you wake in the night?", "times")}
        {wokeInTheNight &&
          number("minutesAwake", "About how long were you awake in the night, all together?", "minutes")}
        {time("finalWake", "What time did you wake for the last time?")}
        {time("outOfBed", "What time did you get out of bed?")}
      </div>
      <p className="small diary-hint">Your best guess is fine. There is no need to watch the clock at night.</p>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <div className="rise-actions">
        <button type="submit" className="main wide" disabled={saving}>
          {saving ? "Saving…" : "Save this morning’s diary"} {!saving && <Icon name="check" />}
        </button>
        {onCancel && (
          <button type="button" className="ghost" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
