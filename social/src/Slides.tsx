// From quizOS's site kit (kit/site/social/src/Slides.tsx). Change it there, then `npm run kit -- sync`: this copy is replaced.
import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { BRAND } from "./brand";
import { BODY, C, DISPLAY, Mark, parts } from "./kit";

/**
 * Slides: a picture slideshow (a TikTok photo post, an Instagram carousel).
 * One frame is one slide, so the render is a set of pictures, not a clip.
 * The same recipe is drawn twice: tall (1080 x 1920, TikTok) and feed (1080 x 1350, Instagram).
 * scripts/slides.mjs checks the recipe and writes the pictures.
 */

export type SlideRow = { chip?: string; text: string };

export type Slide =
  /** The first slide: a full picture, the title of the routine, and a reason to swipe. */
  | { type: "cover"; image: string; focus?: string; kicker?: string; title: string; sub?: string; dim?: number }
  /** One step: a picture, when it happens, what to do, and one line of why or how. */
  | { type: "step"; image: string; focus?: string; chip?: string; title: string; text?: string }
  /** The whole routine on one page: the slide people screenshot. */
  | { type: "page"; kicker?: string; title: string; rows: SlideRow[]; foot?: string }
  /** The last slide: what to do next. */
  | { type: "end"; image?: string; focus?: string; title: string; sub?: string; button?: string };

export type SlidesProps = {
  id: string;
  /** Top line of every slide: the company, then the series ("PawCraft · The routine"). */
  series?: string | null;
  slides: Slide[];
};

/** "*word*" is coloured, and a word with a hyphen ("8-week-old") is never cut in two. */
const Rich: React.FC<{ text: string; hi?: "color"; color?: string }> = ({ text, color = C.lime }) => (
  <>
    {parts(text).map((p, i) => (
      <span key={i} style={p.hi ? { color } : undefined}>
        {p.text.split(/(\S*-\S*)/).map((w, j) => (w.includes("-") ? <span key={j} style={{ whiteSpace: "nowrap" }}>{w}</span> : w))}
      </span>
    ))}
  </>
);

const PAPER = BRAND.paper;
const INK = C.ink;
const GREEN = C.green;

/** What the apps cover on a tall slide; a feed slide only needs a margin. */
const useBox = () => {
  const { height } = useVideoConfig();
  const tall = height > 1500;
  return { tall, top: tall ? 230 : 64, bottom: tall ? height - 1490 : 64, side: 64, k: tall ? 1 : 0.9 };
};

const Header: React.FC<{ series?: string | null; index: number; total: number; light?: boolean }> = ({ series, index, total, light }) => {
  const { k } = useBox();
  const color = light ? "rgba(255,255,255,0.92)" : GREEN;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: BODY, fontWeight: 800, fontSize: 30 * k, letterSpacing: "0.1em", textTransform: "uppercase", color }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Mark size={34 * k} color={light ? C.lime : GREEN} />
        {series ?? BRAND.name}
      </div>
      <div style={{ letterSpacing: "0.04em" }}>
        {index + 1} / {total}
      </div>
    </div>
  );
};

const Chip: React.FC<{ text: string; size: number }> = ({ text, size }) => (
  <div style={{ alignSelf: "flex-start", background: INK, color: C.lime, fontFamily: BODY, fontWeight: 800, fontSize: size, letterSpacing: "0.02em", padding: `${size * 0.22}px ${size * 0.56}px ${size * 0.28}px`, borderRadius: 999, whiteSpace: "nowrap" }}>{text}</div>
);

const Cover: React.FC<{ slide: Extract<Slide, { type: "cover" }>; series?: string | null; index: number; total: number }> = ({ slide, series, index, total }) => {
  const { top, bottom, side, k } = useBox();
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Img src={staticFile(slide.image)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: slide.focus ?? "50% 50%" }} />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(8,14,11,0.62) 0%, rgba(8,14,11,0.05) 24%, rgba(8,14,11,${slide.dim ?? 0.1}) 46%, rgba(8,14,11,0.9) 86%)` }} />
      <div style={{ position: "absolute", left: side, right: side, top }}>
        <Header series={series} index={index} total={total} light />
      </div>
      <div style={{ position: "absolute", left: side, right: side, bottom: bottom + 10, display: "flex", flexDirection: "column", gap: 22 * k }}>
        {slide.kicker ? (
          <div style={{ alignSelf: "flex-start", background: C.lime, color: INK, fontFamily: BODY, fontWeight: 800, fontSize: 38 * k, letterSpacing: "0.06em", textTransform: "uppercase", padding: "10px 26px 12px", borderRadius: 999 }}>{slide.kicker}</div>
        ) : null}
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 112 * k, lineHeight: 1.0, letterSpacing: "-0.025em", color: C.white, textShadow: "0 6px 30px rgba(0,0,0,0.55)", textWrap: "balance" }}>
          <Rich text={slide.title} hi="color" />
        </div>
        {slide.sub ? (
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: BODY, fontWeight: 700, fontSize: 48 * k, color: C.white }}>
            {slide.sub}
            <span style={{ color: C.lime, fontWeight: 800 }}>→</span>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const Step: React.FC<{ slide: Extract<Slide, { type: "step" }>; series?: string | null; index: number; total: number }> = ({ slide, series, index, total }) => {
  const { top, bottom, side, k } = useBox();
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <div style={{ position: "absolute", left: side, right: side, top, bottom, display: "flex", flexDirection: "column" }}>
        <Header series={series} index={index} total={total} />
        <div style={{ flex: 1, minHeight: 0, marginTop: 30 * k, borderRadius: 44, overflow: "hidden", boxShadow: "0 18px 50px rgba(20,38,30,0.22)", position: "relative" }}>
          <Img src={staticFile(slide.image)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: slide.focus ?? "50% 50%" }} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 * k, marginTop: 40 * k }}>
          {slide.chip ? <Chip text={slide.chip} size={44 * k} /> : null}
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 92 * k, lineHeight: 1.0, letterSpacing: "-0.02em", color: INK, textWrap: "balance" }}>
            <Rich text={slide.title} hi="color" color={GREEN} />
          </div>
          {slide.text ? <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 50 * k, lineHeight: 1.26, color: "rgba(20,38,30,0.82)", textWrap: "pretty" }}>{slide.text}</div> : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Page: React.FC<{ slide: Extract<Slide, { type: "page" }>; series?: string | null; index: number; total: number }> = ({ slide, series, index, total }) => {
  const { top, bottom, side, k } = useBox();
  const rowSize = (slide.rows.length > 6 ? 40 : 44) * k;
  return (
    <AbsoluteFill style={{ background: GREEN }}>
      <div style={{ position: "absolute", left: side, right: side, top, bottom, display: "flex", flexDirection: "column" }}>
        <Header series={series} index={index} total={total} light />
        <div style={{ flex: 1, minHeight: 0, marginTop: 30 * k, background: PAPER, borderRadius: 44, padding: `${44 * k}px ${44 * k}px ${40 * k}px`, display: "flex", flexDirection: "column", boxShadow: "0 22px 60px rgba(0,0,0,0.35)" }}>
          {slide.kicker ? <div style={{ fontFamily: BODY, fontWeight: 800, fontSize: 30 * k, letterSpacing: "0.1em", textTransform: "uppercase", color: GREEN }}>{slide.kicker}</div> : null}
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 76 * k, lineHeight: 1.0, letterSpacing: "-0.02em", color: INK, marginTop: 8, textWrap: "balance" }}>
            <Rich text={slide.title} hi="color" color={GREEN} />
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", marginTop: 22 * k }}>
            {slide.rows.map((row, i) => (
              <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 22 * k, borderTop: i ? "2px solid rgba(20,38,30,0.12)" : "none", paddingTop: i ? 16 * k : 0 }}>
                <div style={{ flex: "0 0 auto", width: 226 * k, fontFamily: BODY, fontWeight: 800, fontSize: rowSize * 0.84, color: GREEN, paddingTop: rowSize * 0.1 }}>{row.chip ?? `${i + 1}.`}</div>
                <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: rowSize, lineHeight: 1.2, color: INK }}>{row.text}</div>
              </div>
            ))}
          </div>
        </div>
        {slide.foot ? (
          <div style={{ alignSelf: "center", marginTop: 26 * k, background: C.lime, color: INK, fontFamily: BODY, fontWeight: 800, fontSize: 42 * k, padding: "14px 34px 16px", borderRadius: 999 }}>{slide.foot}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

const End: React.FC<{ slide: Extract<Slide, { type: "end" }>; series?: string | null; index: number; total: number }> = ({ slide, series, index, total }) => {
  const { top, bottom, side, k } = useBox();
  return (
    <AbsoluteFill style={{ background: INK }}>
      {slide.image ? (
        <>
          <Img src={staticFile(slide.image)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: slide.focus ?? "50% 50%" }} />
          <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(8,14,11,0.66) 0%, rgba(8,14,11,0.2) 30%, rgba(8,14,11,0.9) 78%)" }} />
        </>
      ) : null}
      <div style={{ position: "absolute", left: side, right: side, top }}>
        <Header series={series} index={index} total={total} light />
      </div>
      <div style={{ position: "absolute", left: side, right: side, bottom: bottom + 10, display: "flex", flexDirection: "column", gap: 26 * k }}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 108 * k, lineHeight: 1.0, letterSpacing: "-0.025em", color: C.white, textShadow: "0 6px 30px rgba(0,0,0,0.55)", textWrap: "balance" }}>
          <Rich text={slide.title} hi="color" />
        </div>
        {slide.sub ? <div style={{ fontFamily: BODY, fontWeight: 600, fontSize: 50 * k, lineHeight: 1.26, color: "rgba(255,255,255,0.9)" }}>{slide.sub}</div> : null}
        {slide.button ? (
          <div style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 16, background: C.lime, color: INK, fontFamily: BODY, fontWeight: 800, fontSize: 52 * k, padding: "20px 40px 24px", borderRadius: 999, boxShadow: "0 14px 40px rgba(0,0,0,0.45)" }}>
            {slide.button}
            <span>→</span>
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export const Slides: React.FC<SlidesProps> = ({ series, slides }) => {
  const frame = useCurrentFrame();
  const index = Math.min(Math.max(0, frame), slides.length - 1);
  const slide = slides[index];
  if (!slide) return <AbsoluteFill style={{ background: PAPER }} />;
  const shared = { series, index, total: slides.length };
  if (slide.type === "cover") return <Cover slide={slide} {...shared} />;
  if (slide.type === "step") return <Step slide={slide} {...shared} />;
  if (slide.type === "page") return <Page slide={slide} {...shared} />;
  return <End slide={slide} {...shared} />;
};
