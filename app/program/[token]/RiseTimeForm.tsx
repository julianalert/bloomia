"use client";

// The one time she gets up at, every day. Chosen in session 2, saved by
// app/api/program/rise-time.

import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icons";
import { isTime } from "@/lib/sleepWindow";

export function RiseTimeForm({
  token,
  current,
  onSaved,
  onCancel,
}: {
  token: string;
  current?: string;
  onSaved: (riseTime: string) => void;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(current ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!isTime(value)) {
      setError("Please choose a time.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/program/rise-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, riseTime: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "");
      setSaving(false);
      onSaved(value);
    } catch (err) {
      setError((err instanceof Error && err.message) || "Something went wrong saving that. Please try again.");
      setSaving(false);
    }
  }

  return (
    <form className="rise-form" onSubmit={submit} noValidate>
      <label className="prog-field">
        <span>The time you will get up every day, weekends included</span>
        <input
          type="time"
          className="prog-input"
          value={value}
          step={300}
          onChange={(e) => {
            // Some browsers report seconds
            setValue(e.target.value.slice(0, 5));
            setError(null);
          }}
        />
      </label>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <div className="rise-actions">
        <button type="submit" className="main" disabled={saving}>
          {saving ? "Saving…" : "Save my getting-up time"} {!saving && <Icon name="check" />}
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
