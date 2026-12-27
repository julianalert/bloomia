"use client";

// A date said the way her own clock has it. The server does not know her time zone, so it
// writes the date as it falls in UTC and the browser corrects it once the page is loaded.

import { useEffect, useState } from "react";

const say = (iso: string, timeZone?: string): string =>
  new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone });

export function LocalDate({ iso }: { iso: string }) {
  const [text, setText] = useState(() => say(iso, "UTC"));
  useEffect(() => setText(say(iso)), [iso]);
  return <time dateTime={iso}>{text}</time>;
}
