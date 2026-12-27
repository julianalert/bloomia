"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** After a payment, the purchase is recorded a few seconds later: look again until it shows. */
export function Arriving() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      router.refresh();
      if (tries >= 10) window.clearInterval(timer);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [router]);
  return (
    <p className="notice extras-arriving" role="status">
      Your payment went through. It will appear here in a few seconds, and we have emailed you the link.
    </p>
  );
}
