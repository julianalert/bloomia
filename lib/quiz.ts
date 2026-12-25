// The assessment: one question per screen, essentials only.
// Safe to import from client and server code (no browser or Node APIs).
//
// Every screen has a stable `key` (the IntakeData field it fills) and its
// position in SCREENS is its funnel step (1-based). Tracking and reporting
// use both, so add new screens rather than renaming old keys.

import type { IntakeData } from "@/types/intake";

export interface QuizOption {
  v: string;
  l: string;
  /** Multi-select only: picking it clears the others, and the others clear it */
  exclusive?: boolean;
}

export interface QuizScreen {
  key: keyof IntakeData;
  kind: "single" | "multi" | "number" | "text" | "email";
  title: string;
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

export const SYMPTOMS: QuizOption[] = [
  { v: "hot_flashes", l: "Hot flashes" },
  { v: "night_sweats", l: "Night sweats" },
  { v: "sleep", l: "Waking at 3am" },
  { v: "fatigue", l: "Exhaustion" },
  { v: "weight", l: "Belly weight" },
  { v: "brain_fog", l: "Brain fog" },
  { v: "anxiety", l: "Anxiety" },
  { v: "mood", l: "Irritability" },
  { v: "low_mood", l: "Low mood" },
  { v: "joint_pain", l: "Aching joints" },
  { v: "libido", l: "Low libido" },
  { v: "vaginal", l: "Vaginal dryness" },
  { v: "palpitations", l: "Palpitations" },
  { v: "skin_hair", l: "Skin or hair changes" },
];

export const SCREENS: QuizScreen[] = [
  {
    key: "symptoms",
    kind: "multi",
    title: "What are you dealing with right now?",
    sub: "Pick all that apply.",
    options: SYMPTOMS,
    twoCol: true,
  },
  {
    key: "worst_symptom",
    kind: "single",
    title: "Which one disrupts your life the most?",
    fromSymptoms: true,
    showIf: (d) => (d.symptoms ?? []).length > 1,
  },
  {
    key: "stage",
    kind: "single",
    title: "Where are you in your menopause journey?",
    options: [
      { v: "peri_early", l: "Early perimenopause" },
      { v: "peri_late", l: "Late perimenopause" },
      { v: "menopause", l: "Menopause" },
      { v: "post", l: "Postmenopause" },
      { v: "unsure", l: "I'm not sure" },
    ],
  },
  {
    key: "duration",
    kind: "single",
    title: "How long have you had symptoms?",
    options: [
      { v: "lt6mo", l: "Less than 6 months" },
      { v: "6_12", l: "6 to 12 months" },
      { v: "1_3yr", l: "1 to 3 years" },
      { v: "3plus", l: "More than 3 years" },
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
    sub: "It goes on the cover of your Protocol.",
    placeholder: "Sophie",
  },
  {
    key: "email",
    kind: "email",
    title: "Where should we send your Protocol?",
    placeholder: "you@email.com",
  },
];

/** Funnel step of a screen: 1 for the first question. 0 means "opened". */
export const stepOf = (key: string): number => SCREENS.findIndex((s) => s.key === key) + 1;

export const FINAL_STEP = SCREENS.length;

/** The screens this visitor goes through, given the answers so far */
export const screensFor = (data: IntakeData): QuizScreen[] =>
  SCREENS.filter((s) => !s.showIf || s.showIf(data));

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
