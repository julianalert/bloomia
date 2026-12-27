// What an order's intake_data can hold. The assessment (lib/quiz.ts) asks for:
// symptoms, worst_symptom, stage, duration, hrt, conditions, wake_freq, diet,
// activity, goals, age, name, email. The other fields are only on orders made
// with the earlier, longer assessment.
export interface IntakeData {
  // Step 1 — Symptoms
  symptoms?: string[];
  // A symptom key (e.g. "night_sweats"); free text on older orders
  worst_symptom?: string;
  // From what her periods are doing (lib/quiz.ts). "regular" = still regular, so no stage is
  // established; on orders before 2026-12-27 she picked the stage herself and "regular" did not exist.
  stage?: "regular" | "peri_early" | "peri_late" | "menopause" | "post" | "unsure";

  // Step 2 — Severity & health context
  // keys match SYMPTOMS[].v from the assessment form
  severity?: Record<string, number>;
  duration?: "lt6mo" | "6_12" | "1_3yr" | "3plus";
  hrt?: "none" | "prescribed" | "bioidentical" | "considering" | "stopped";
  conditions?: string[];
  current_supplements?: string;

  // Step 3 — Sleep
  sleep_hours?: string;
  wake_freq?: string;
  sleep_disruptors?: string[];
  sleep_environment?: string[];
  stress?: "low" | "mod" | "high" | "very_high";

  // Step 4 — Nutrition & lifestyle
  diet?: "omni" | "pesc" | "veg" | "vegan" | "lowcarb" | "med";
  diet_quality?: string;
  diet_restrictions?: string;
  nutrition_challenges?: string[];
  activity?: "sed" | "light" | "mod" | "active" | "very";
  exercise?: string[];

  // Step 5 — Goals
  goals?: string[];
  motivation?: "full" | "mod" | "small" | "clarity";
  free_text?: string;

  // Step 6 — Profile (name/email promoted to order top-level columns too)
  name?: string;
  age?: number;
  email?: string;
  country?: string;
}

// Full intake — all fields required — used at generation time
export interface CompleteIntakeData
  extends Required<
    Omit<
      IntakeData,
      | "worst_symptom"
      | "current_supplements"
      | "diet_restrictions"
      | "sleep_environment"
      | "free_text"
      | "country"
    >
  > {
  worst_symptom?: string;
  current_supplements?: string;
  diet_restrictions?: string;
  sleep_environment?: string[];
  free_text?: string;
  country?: string;
}
