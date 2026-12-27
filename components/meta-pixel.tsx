"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackMetaPage } from "@/lib/meta-pixel";

/**
 * The Meta pixel. Tells Meta which pages a visitor from our ads saw and when an order is paid;
 * the assessment and the pay button report through lib/track.ts. What is sent, and what never
 * is, is in lib/meta-pixel.ts. Only on the real site: local work and preview deployments
 * report nothing.
 */
export function MetaPixel() {
  const pathname = usePathname();
  useEffect(() => {
    // One tick later, so every page has read its own address first: the confirmation page
    // shows the order reference it finds there, and the tag then takes it out of the address.
    const timer = window.setTimeout(trackMetaPage, 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);
  return null;
}
