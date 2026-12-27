// From quizOS's site kit (kit/site/social/src/Root.tsx). Change it there, then `npm run kit -- sync`: this copy is replaced.
import React from "react";
import { Composition } from "remotion";
import { Reel } from "./Reel";
import { Slides, type SlidesProps } from "./Slides";
import { BRAND } from "./brand";
import { FPS, H, W, type ReelProps } from "./types";

const empty: ReelProps = {
  id: "empty",
  duration: 3,
  series: BRAND.name,
  shots: [],
  elements: [{ type: "hook", from: 0, to: 3, lines: ["One *reel*", "a day"] }],
  captions: null,
  words: [],
  voice: null,
  music: null,
  sounds: [],
};

const noSlides: SlidesProps = { id: "empty", series: BRAND.name, slides: [{ type: "end", title: "One *slideshow*" }] };
const slideCount = ({ props }: { props: SlidesProps }) => ({ durationInFrames: Math.max(1, props.slides.length) });

export const Root: React.FC = () => (
  <>
    <Composition
      id="Reel"
      component={Reel}
      width={W}
      height={H}
      fps={FPS}
      durationInFrames={FPS * 3}
      defaultProps={empty}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, Math.ceil(props.duration * FPS)) })}
    />
    {/* A slideshow: one frame is one slide. Tall for TikTok, feed (4:5) for Instagram. */}
    <Composition id="Slides" component={Slides} width={W} height={H} fps={FPS} durationInFrames={1} defaultProps={noSlides} calculateMetadata={slideCount} />
    <Composition id="SlidesFeed" component={Slides} width={W} height={1350} fps={FPS} durationInFrames={1} defaultProps={noSlides} calculateMetadata={slideCount} />
  </>
);
