"use client";

import { useEffect } from "react";
import { captureAttribution } from "@/lib/track";

/** Remembers the traffic source on whichever page the visitor lands on. */
export function AttributionCapture() {
  useEffect(() => {
    captureAttribution();
  }, []);
  return null;
}
