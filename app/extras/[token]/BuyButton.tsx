"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";

/** Opens Stripe's payment page for one extra. Nothing is charged from this page. */
export function BuyButton({ token, item, label }: { token: string; item: string; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buy() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/buy-extra", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, item, code: sessionStorage.getItem("bloomia_code") }),
      });
      const body = await res.json();
      if (!res.ok || !body.url) throw new Error(body.error || "failed");
      window.location.href = body.url;
    } catch {
      setError("Something went wrong opening the payment page. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button className="main" type="button" onClick={buy} disabled={busy}>
        {busy ? "Opening secure payment…" : label} {!busy && <Icon name="arrow" />}
      </button>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
