// Everything Bloomia sells, in one place. Safe to import from client and server code.
// Prices are in US cents. Change a price here and the order page, the checkout, the
// confirmation page and the emails all follow.
//
// The ladder: free check (the assessment and its result) → the Protocol → two small
// add-ons at checkout → the sleep program offered right after payment → a shorter
// version if she declines.

// Customers read "your plan" everywhere. "Protocol" is only its name inside the code, the
// database, Stripe's metadata and the first links sent to buyers (next.config.mjs).
export const PROTOCOL = {
  id: "protocol",
  name: "Personalized 6-Week Plan",
  cents: 2700,
} as const;

export type AddonId = "partner" | "audio";

export interface Addon {
  id: AddonId;
  name: string;
  cents: number;
  /** One line under the name on the order page */
  pitch: string;
  /** "See what's inside" */
  inside: string[];
}

export const ADDONS: Record<AddonId, Addon> = {
  partner: {
    id: "partner",
    name: "A page for your partner",
    cents: 900,
    pitch: "So the person you live with understands what is happening, without you having to explain it.",
    inside: [
      "Written to them, about what you told us",
      "What is going on, and what it is not",
      "What helps, and what to stop saying",
      "One page to print or send",
    ],
  },
  audio: {
    id: "audio",
    name: "Wind-down audio pack",
    cents: 900,
    pitch: "Two guided audios: one for the end of the day, one for when you are awake at 3am.",
    inside: [
      "Wind down: about 10 minutes, for bedtime",
      "Back to sleep: about 6 minutes, for the middle of the night",
      "A calm voice and slow breathing, nothing to learn",
      "Listen on your phone, as often as you like",
    ],
  },
};

export const ADDON_IDS = Object.keys(ADDONS) as AddonId[];

/** The folder under /public/audio that holds the audio pack. Linked only from a buyer's own pages. */
export const AUDIO_FOLDER = "c9e7c4e8c7993593d6dcf265";

export const AUDIO_TRACKS = [
  { file: "wind-down.mp3", title: "Wind down", when: "For the end of the day, in bed or on the sofa" },
  { file: "back-to-sleep.mp3", title: "Back to sleep", when: "For when you wake in the night" },
] as const;

/** full = all six sessions; starter = the first two; rest = sessions 3 to 6, for a starter buyer */
export type ProgramId = "full" | "starter" | "rest";

export interface ProgramOffer {
  id: ProgramId;
  name: string;
  cents: number;
}

export const PROGRAMS: Record<ProgramId, ProgramOffer> = {
  full: { id: "full", name: "The 8-Week Sleep Program", cents: 6700 },
  starter: { id: "starter", name: "Sleep Program: the first two weeks", cents: 2700 },
  rest: { id: "rest", name: "Sleep Program: weeks 3 to 8", cents: 4000 },
};

/** How many sessions each purchase opens */
export const STARTER_SESSIONS = 2;

export const dollars = (cents: number): string =>
  cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;

export const isAddonId = (v: unknown): v is AddonId => typeof v === "string" && v in ADDONS;
export const isProgramId = (v: unknown): v is ProgramId => typeof v === "string" && v in PROGRAMS;
