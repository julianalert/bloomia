// Line drawings and the margin ornament. Ink and wash colours come from the
// surrounding `.tint-N` colourway (--pen, --wash, --chalk).
function Glint({ x, y, r = 8 }: { x: number; y: number; r?: number }) {
  return (
    <path
      transform={"translate(" + x + " " + y + ") scale(" + r / 10 + ")"}
      fill="currentColor"
      d="M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12Z"
      stroke="none"
    />
  );
}

const wash = "var(--wash)";
const chalk = "var(--chalk)";

function Sleep() {
  return (
    <>
      <path d="M78 20C23 29 19 105 74 119Q113 127 131 84C92 98 57 61 78 20Z" fill={wash} />
      <path d="M74 17C30 24 11 85 57 109M78 20Q62 44 79 69Q103 94 132 82M86 29l2-4" fill="none" />
      <path d="M76 45C73 73 107 97 130 87Q105 126 71 116Q36 105 36 73" fill="none" />
      <path d="M48 55q6 7 13-1M53 58l-2 5m6-6 2 4M44 76q12 11 23-2" fill="none" />
      <Glint x={113} y={32} r={14} />
      <Glint x={132} y={59} r={6} />
      <Glint x={97} y={56} r={5} />
      <Glint x={22} y={91} r={7} />
      <path d="M9 115q26-9 64 1t62-4M41 128q18-6 39 0t59-7" />
    </>
  );
}
function Heat() {
  return (
    <>
      <path d="M79 127 7 58q7-10 21-16 6-14 20-15 12-12 30-7 15-6 29 4 18 1 26 15 13 3 22 15Z" fill={wash} />
      <path d="M76 95 10 57q4-8 18-15 6-14 20-15 12-12 30-7 15-6 29 4 18 1 26 15 13 3 19 15L88 96Q79 90 76 95Z" fill={chalk} stroke="none" />
      <path d="M79 125 8 57q6-10 20-15 6-14 20-15 12-12 30-7 15-6 29 4 18 1 26 15 13 3 22 15l-75 72M28 42l51 81L48 27l30 96V20l4 101 25-97-23 96 49-81-50 84M26 73Q80 13 137 70M48 94q33-34 61-1" />
      <circle cx="79" cy="115" r="7" fill={wash} />
      <path d="M78 123q-7 15-16 8m16-6q10 10 9 13" />
      <Glint x={24} y={99} r={10} />
      <Glint x={136} y={97} r={6} />
    </>
  );
}
function Focus() {
  return (
    <>
      <path d="M69 56C60 35 81 18 101 19q30 1 33 32t-26 35Q82 96 69 56Z" fill={wash} stroke="none" />
      <path d="M30 98C-9 77 19 42 46 58c-2-29 44-38 53-4 32-16 43 23 25 36q-11 6-14 7" fill={chalk} />
      <path d="M33 96C14 94 5 67 26 56M46 59q9 7 10 16m28-5q10-26 38-16M76 32q26-25 46 0t3 34M104 9V2m22 13 5-7m8 26 8-4m-6 23h10M27 109q14-6 38 0t60-9M60 121q20 13 41-1" />
      <Glint x={43} y={23} r={10} />
      <Glint x={24} y={36} r={4} />
      <Glint x={136} y={111} r={8} />
    </>
  );
}
function Mood() {
  return (
    <>
      <path d="M79 119C-31 50 38-14 80 46c29-53 96-20 45 37Q100 111 79 119Z" fill={wash} stroke="none" />
      <path d="M8 106C49 149 170 57 119 27c-23-14-49 14-41 36 8-20-15-54-42-34-50 35 82 128 115 73" />
      <path d="M12 114c40 33 133-33 121-73M31 36C7 74 107 133 145 113M65 19l-5-7m19 7V5m14 15 6-9" />
      <Glint x={19} y={80} r={9} />
      <Glint x={146} y={40} r={6} />
    </>
  );
}
function Calendar() {
  return (
    <>
      <path d="M35 32q26-3 87-10l16 86-96 14Z" fill={wash} stroke="none" />
      <path d="M22 30q55-1 96-12l10 87-91 12Z" fill={chalk} />
      <path d="m28 50 92-13M46 34l-1-16c0-7 7-8 8-2l1 7M91 28l-1-16c0-7 7-8 8-2l1 8M38 61l7-1m11-1 7-1m11-1 7-1m13-3 7-1m-60 25 7-1m11-1 6-1m-22 19 7-1m12-1 6-1" />
      <path d="M83 81c-2-6 7-17 10-25 8 12 20 17 18 27-1 19-26 18-28-2Z" fill={wash} />
      <path d="M91 85q2 6 9 4m-57 33 92-12-10-68" />
      <Glint x={140} y={40} r={8} />
      <Glint x={18} y={92} r={11} />
    </>
  );
}
function Flower() {
  return (
    <>
      <path d="M76 51Q76 16 113 8q21 34-18 68" fill={chalk} />
      <path d="M95 82C60 87 49 48 57 21q24 7 40 31 9-19 40-30 2 41-42 60Z" fill={wash} />
      <path d="M68 126Q73 91 96 57M69 126Q72 93 29 64q-4 43 40 62" fill={chalk} />
      <path d="M70 126q9-26 65-42-21 45-65 42ZM61 30q1 23 18 41m31-7q13-8 18-20M71 125q23-15 37-21m-39 19Q57 99 42 87M95 59q9-36 11-36" />
      <Glint x={32} y={32} r={13} />
      <Glint x={14} y={51} r={5} />
      <Glint x={146} y={71} r={7} />
    </>
  );
}

const scenes = [Sleep, Heat, Focus, Mood, Calendar, Flower];

/** 0 moon · 1 fan · 2 cloud and sun · 3 heart · 4 calendar · 5 flower */
export function Drawing({ i }: { i: number }) {
  const Scene = scenes[i] ?? Sleep;
  return (
    <svg
      viewBox="0 0 160 140"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.45"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="scene"
    >
      <Scene />
    </svg>
  );
}

// A single freehand blossom, repeated as an oversized margin ornament.
export function Bloom() {
  return (
    <svg
      className="marginbloom"
      viewBox="0 0 320 360"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
    >
      <path d="M183 161C162 141 66 40 112 26C138 19 148-1 166 4C238 23 181 116 183 161C211 60 255 20 283 43C306 61 335 67 313 103C299 130 217 162 185 162C308 148 350 209 304 239C285 253 276 275 244 255C213 237 192 179 185 165C235 270 221 326 172 307C135 295 118 318 108 273C99 222 164 178 180 167C68 259 39 208 39 207C32 189 14 190 6 163C-2 125 78 109 183 162C73 140 21 107 39 73C50 52 62 28 99 50C131 70 164 125 183 161Z" />
      <path d="M180 159Q145 90 90 65m95 90Q176 54 158 34m9 41q12 34 14 69m7 11Q260 52 275 57m-82 104Q260 133 289 100M191 166q56 30 88 60m-84-60q42 4 103 36M181 172q-25 75-15 110m-29-24q2-26 39-84m-7-10Q78 179 43 155m36 36q62-2 97-26M150 304Q144 326 100 367M187 310Q191 339 154 374" />
      <path d="M183 162l-31-34m29 34-9-44m10 45 15-42m-13 40 32-29m-36 31 44-8m-39 7 33 12m-32-11 22 30m-25-30 7 36m-10-34-9 30m11-33-30 24m28-24-38 6m39-6-40-14" />
    </svg>
  );
}
