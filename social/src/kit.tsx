// From quizOS's site kit (kit/site/social/src/kit.tsx). Change it there, then `npm run kit -- sync`: this copy is replaced.
import React from "react";
import { interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/fonts";
import { BRAND, Mark } from "./brand";
import { TONES } from "./types";

// The company's two typefaces (src/brand.tsx). They are files in public/fonts, so a render needs no network.
export const DISPLAY = BRAND.display;
export const BODY = BRAND.body;
for (const [family, file, weight] of BRAND.fonts) {
  loadFont({ family, url: staticFile(`fonts/${file}`), weight });
}

/** The company's small mark, beside the series' name */
export { Mark };

export const C = TONES;
export const SHADOW = "0 4px 0 rgba(0,0,0,0.28), 0 10px 34px rgba(0,0,0,0.6)";
export const CARD = "rgba(12,18,16,0.86)";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** A springy pop for things that land on a beat: readable from its second frame. */
export const usePop = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 260, mass: 0.6 } });
};

/** A slam: comes from big to its size in four frames, with no bounce. */
export const useSlam = (delay = 0, from = 1.6) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame - delay, [0, 4], [0, 1], CLAMP);
  const eased = 1 - Math.pow(1 - t, 3);
  return { scale: from + (1 - from) * eased, opacity: frame < delay ? 0 : interpolate(frame - delay, [0, 1], [0.5, 1], CLAMP) };
};

/** A quick rise for text. */
export const useRise = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping: 200, stiffness: 240 } });
};

/** Fades the last frames of an element so it does not pop off. */
export const useExit = (frames = 4) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return interpolate(frame, [durationInFrames - frames, durationInFrames - 1], [1, 0], CLAMP);
};

export const clamp = CLAMP;

/** Seconds of the reel to frames inside an element that starts at `from`. */
export const useLocal = (from: number) => {
  const { fps } = useVideoConfig();
  return (seconds: number | undefined, fallback = 0) => (seconds === undefined ? fallback : Math.max(0, Math.round((seconds - from) * fps)));
};

/** "*word*" marks the words to highlight. */
export const parts = (text: string) =>
  text
    .split(/(\*[^*]+\*)/g)
    .filter(Boolean)
    .map((p) => (p.startsWith("*") && p.endsWith("*") ? { text: p.slice(1, -1), hi: true } : { text: p, hi: false }));

export const Rich: React.FC<{ text: string; hi: "block" | "color"; color?: string; ink?: string }> = ({ text, hi, color = C.lime, ink = C.ink }) => (
  <>
    {parts(text).map((p, i) =>
      !p.hi ? (
        <span key={i}>{p.text}</span>
      ) : hi === "block" ? (
        <span key={i} style={{ background: color, color: ink, padding: "0 0.16em", borderRadius: "0.14em", textShadow: "none", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone" }}>
          {p.text}
        </span>
      ) : (
        <span key={i} style={{ color }}>
          {p.text}
        </span>
      ),
    )}
  </>
);
