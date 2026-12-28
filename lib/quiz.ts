// The assessment: one question per screen, essentials only.
// Safe to import from client and server code (no browser or Node APIs).
//
// Every screen has a stable `key` (the IntakeData field it fills) and its
// position in SCREENS is its funnel step (1-based). Tracking and reporting
// use both, so add new screens rather than renaming old keys.

import type { IntakeData } from "@/types/intake";

export interface QuizOption {
  v: string;
  /** What she reads in the assessment: her words, not a clinical term */
  l: string;
  /** The short name used where her answers are listed back (order page). Defaults to `l`. */
  short?: string;
  /** Multi-select only: picking it clears the others, and the others clear it */
  exclusive?: boolean;
}

export interface QuizScreen {
  key: keyof IntakeData;
  kind: "single" | "multi" | "number" | "text" | "email";
  title: string;
  /** A short line above the title */
  kicker?: string;
  /** One sentence above the title. Only the first screen has one: many visitors land on it straight from an ad. */
  intro?: string;
  sub?: string;
  options?: QuizOption[];
  /** Single-select whose options are the symptoms already picked */
  fromSymptoms?: boolean;
  /** Multi-select: most answers allowed */
  max?: number;
  /** Options laid out in two columns (short labels) */
  twoCol?: boolean;
  placeholder?: string;
  /** Left out when false */
  showIf?: (data: IntakeData) => boolean;
}

// Worded as she would say them, and how she feels comes before what a clinic would list:
// women describe this stage first as not feeling like themselves (research/perimenopause-audience-study.md).
// The values are unchanged, so everything that reads stored answers still works.
export const SYMPTOMS: QuizOption[] = [
  { v: "mood", l: "I snap at people I love", short: "Irritability" },
  { v: "anxiety", l: "I feel anxious for no reason", short: "Anxiety" },
  { v: "brain_fog", l: "I lose words and forget things", short: "Brain fog" },
  { v: "low_mood", l: "I feel flat or low", short: "Low mood" },
  { v: "fatigue", l: "I'm exhausted all the time", short: "Exhaustion" },
  { v: "sleep", l: "I wake at 3am and can't get back to sleep", short: "Waking at 3am" },
  { v: "night_sweats", l: "I wake up drenched in sweat", short: "Night sweats" },
  { v: "hot_flashes", l: "I get sudden waves of heat", short: "Hot flashes" },
  { v: "weight", l: "My belly has changed, whatever I do", short: "Belly weight" },
  { v: "palpitations", l: "My heart races or pounds", short: "Palpitations" },
  { v: "joint_pain", l: "My joints ache", short: "Aching joints" },
  { v: "libido", l: "I've lost interest in sex", short: "Low libido" },
  { v: "vaginal", l: "I have vaginal dryness or discomfort", short: "Vaginal dryness" },
  { v: "skin_hair", l: "My skin or hair is changing", short: "Skin or hair changes" },
];

export const SCREENS: QuizScreen[] = [
  {
    key: "symptoms",
    kind: "multi",
    kicker: "Feel like yourself again · about 2 minutes",
    intro: "Start here. Your answers show what comes first.",
    title: "What hasn't felt like you lately?",
    sub: "Pick every one that fits.",
    options: SYMPTOMS,
  },
  {
    key: "worst_symptom",
    kind: "single",
    // Her answer is the priority her plan is built from (lib/buildProtocolPrompt.ts)
    kicker: "Choose your one priority",
    title: "Which one is hardest to live with?",
    sub: "This is where your plan starts. Everything else comes after.",
    fromSymptoms: true,
    showIf: (d) => (d.symptoms ?? []).length > 1,
  },
  {
    key: "duration",
    kind: "single",
    title: "How long has this been going on?",
    options: [
      { v: "lt6mo", l: "Less than 6 months" },
      { v: "6_12", l: "6 to 12 months" },
      { v: "1_3yr", l: "1 to 3 years" },
      { v: "3plus", l: "More than 3 years" },
    ],
  },
  {
    // Asked as what her periods are doing, not as a stage: many women don't know their stage,
    // and one who is 40 with regular periods would not pick "perimenopause" at all. Each answer
    // maps to the stage it points to; "regular" names none. It comes after "how long", which
    // is about what she picked on the first screen; this one is a separate question.
    key: "stage",
    kind: "single",
    title: "What about your periods?",
    sub: "You don't need to know what stage you're in. This tells us.",
    options: [
      { v: "regular", l: "No change", short: "No change" },
      { v: "peri_early", l: "Changing: heavier, lighter or off schedule", short: "Changing" },
      { v: "peri_late", l: "Skipping months, or none for under a year", short: "Skipping months" },
      { v: "menopause", l: "None for more than a year", short: "None for over a year" },
      { v: "post", l: "None for more than 5 years", short: "None for over 5 years" },
      { v: "unsure", l: "Can't tell (pill, IUD, hysterectomy)", short: "Can't tell" },
    ],
  },
  {
    key: "hrt",
    kind: "single",
    title: "Are you using hormone therapy (HRT)?",
    options: [
      { v: "none", l: "No" },
      { v: "prescribed", l: "Yes, prescribed HRT" },
      { v: "bioidentical", l: "Yes, bioidentical hormones" },
      { v: "considering", l: "I'm considering it" },
      { v: "stopped", l: "I stopped recently" },
    ],
  },
  {
    key: "conditions",
    kind: "multi",
    title: "Do any of these apply to you?",
    sub: "So every recommendation is safe for you.",
    options: [
      { v: "thyroid", l: "Thyroid condition" },
      { v: "breast_cancer", l: "History of breast cancer" },
      { v: "cardio", l: "Cardiovascular disease" },
      { v: "diabetes", l: "Diabetes or insulin resistance" },
      { v: "osteo", l: "Osteoporosis" },
      { v: "none", l: "None of these", exclusive: true },
    ],
  },
  {
    key: "wake_freq",
    kind: "single",
    title: "How often do you wake up at night?",
    options: [
      { v: "Never / rarely", l: "Rarely or never" },
      { v: "1–2 times", l: "1 to 2 times" },
      { v: "3–4 times", l: "3 to 4 times" },
      { v: "More than 4", l: "More than 4 times" },
    ],
  },
  {
    key: "diet",
    kind: "single",
    title: "How do you eat most days?",
    options: [
      { v: "omni", l: "A bit of everything" },
      { v: "med", l: "Mediterranean" },
      { v: "pesc", l: "Pescatarian" },
      { v: "veg", l: "Vegetarian" },
      { v: "vegan", l: "Vegan" },
      { v: "lowcarb", l: "Low-carb or keto" },
    ],
  },
  {
    key: "activity",
    kind: "single",
    title: "How active are you right now?",
    options: [
      { v: "sed", l: "Mostly sitting" },
      { v: "light", l: "Light: occasional walks" },
      { v: "mod", l: "Moderate: 2 to 3 times a week" },
      { v: "active", l: "Active: 4 to 5 times a week" },
      { v: "very", l: "Very active: every day" },
    ],
  },
  {
    key: "goals",
    kind: "multi",
    title: "What do you want most?",
    sub: "Pick up to 3.",
    max: 3,
    twoCol: true,
    options: [
      { v: "fewer_hot_flashes", l: "Fewer hot flashes" },
      { v: "sleep", l: "Sleep through the night" },
      { v: "lose_weight", l: "Lose belly weight" },
      { v: "energy", l: "Get my energy back" },
      { v: "calmer", l: "Feel calmer" },
      { v: "mood", l: "A steadier mood" },
      { v: "intimacy", l: "Better intimacy" },
      { v: "bones", l: "Protect my bones" },
      { v: "understand", l: "Understand my body" },
      { v: "doctor", l: "Talk to my doctor" },
    ],
  },
  {
    key: "age",
    kind: "number",
    title: "How old are you?",
    placeholder: "49",
  },
  {
    key: "name",
    kind: "text",
    title: "What's your first name?",
    sub: "It goes on the cover of your plan.",
    placeholder: "Sophie",
  },
  {
    key: "email",
    kind: "email",
    title: "Where should we send your plan?",
    placeholder: "you@email.com",
  },
];

/** Funnel step of a screen: 1 for the first question. 0 means "opened". */
export const stepOf = (key: string): number => SCREENS.findIndex((s) => s.key === key) + 1;

export const FINAL_STEP = SCREENS.length;

/** The screens this visitor goes through, given the answers so far */
export const screensFor = (data: IntakeData): QuizScreen[] =>
  SCREENS.filter((s) => !s.showIf || s.showIf(data));

/** Her priority in two or three words, once she has chosen it (or picked a single symptom) */
export const priorityLabel = (data: IntakeData): string | undefined => {
  const option = SYMPTOMS.find((s) => s.v === withDerived(data).worst_symptom);
  return option && (option.short ?? option.l);
};

export const symptomLabel = (v: string): string => SYMPTOMS.find((s) => s.v === v)?.l ?? v;

/**
 * What gets stored, on top of the raw answers. The most disruptive symptom is
 * also written into `severity` (3 = severe), which the lead emails and the
 * Protocol read to decide what comes first. With one symptom picked, that one
 * is the most disruptive without asking.
 */
export function withDerived(data: IntakeData): IntakeData {
  const symptoms = data.symptoms ?? [];
  const worst =
    symptoms.length === 1
      ? symptoms[0]
      : data.worst_symptom && symptoms.includes(data.worst_symptom)
        ? data.worst_symptom
        : undefined;
  return {
    ...data,
    worst_symptom: worst,
    severity: worst ? { [worst]: 3 } : {},
  };
}
