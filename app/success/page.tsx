"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { FunnelHeader } from "@/components/site";
import { track } from "@/lib/track";
import "./success.css";

const next = [
  "Your answers are processed and your 20+ page document is generated.",
  "It’s rendered into your personalised Protocol and sent to your email.",
  "It arrives in your inbox within 24 hours — usually much sooner.",
];

export default function SuccessPage() {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSessionId(params.get("session_id"));
    track("success_viewed", { order_id: sessionStorage.getItem("orderId") });
    // Assessment is complete and paid — clear the working order reference
    // and the saved assessment progress.
    sessionStorage.removeItem("orderId");
    sessionStorage.removeItem("bloomia_quiz");
  }, []);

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
          <h1>
            Payment confirmed.
            <br />
            Your Protocol is <em>being generated.</em>
          </h1>
          <p>
            Thank you — your order is in. Our system is now building your personalised Menopause Management Protocol
            from your assessment.
          </p>

          <div className="next">
            <div className="eyebrow">What happens now</div>
            <ol>
              {next.map((text, i) => (
                <li key={text}>
                  <span aria-hidden="true">0{i + 1}</span>
                  {text}
                </li>
              ))}
            </ol>
          </div>

          <p className="muted">
            Keep an eye on your inbox (and your spam folder, just in case). If you don&apos;t receive your Protocol
            within 24 hours, reach out to support and we&apos;ll sort it out right away.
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
