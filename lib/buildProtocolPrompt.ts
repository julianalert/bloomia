import { IntakeData } from "@/types/intake";

const symptomLabels: Record<string, string> = {
  hot_flashes: "hot flashes",
  night_sweats: "night sweats",
  sleep: "sleep disruption",
  weight: "weight gain / belly fat",
  brain_fog: "brain fog",
  mood: "mood swings",
  anxiety: "anxiety",
  low_mood: "low mood",
  joint_pain: "joint / muscle pain",
  fatigue: "fatigue / low energy",
  libido: "low libido",
  vaginal: "vaginal dryness",
  skin_hair: "skin / hair changes",
  palpitations: "palpitations",
  headaches: "headaches",
  bladder: "bladder changes",
};

const stageLabels: Record<string, string> = {
  peri_early: "early perimenopause",
  peri_late: "late perimenopause",
  menopause: "menopause",
  post: "postmenopause",
  unsure: "perimenopause (stage uncertain)",
};

const hrtContext: Record<string, string> = {
  none: "She is not currently using any hormonal therapy.",
  prescribed: "She is on prescribed HRT but still experiencing significant symptoms.",
  bioidentical: "She uses bioidentical hormones.",
  considering: "She is considering HRT but has not yet started.",
  stopped: "She recently stopped HRT.",
};

const durationLabels: Record<string, string> = {
  lt6mo: "less than 6 months",
  "6_12": "6–12 months",
  "1_3yr": "1–3 years",
  "3plus": "3+ years",
};

const dietLabels: Record<string, string> = {
  omni: "omnivore",
  pesc: "pescatarian",
  veg: "vegetarian",
  vegan: "vegan",
  lowcarb: "low-carb / keto",
  med: "Mediterranean",
};

const activityLabels: Record<string, string> = {
  sed: "mostly sedentary",
  light: "light (occasional walks)",
  mod: "moderate (2–3 times a week)",
  active: "active (4–5 times a week)",
  very: "very active (daily)",
};

const conditionLabels: Record<string, string> = {
  thyroid: "thyroid condition",
  breast_cancer: "history of breast cancer",
  cardio: "cardiovascular disease",
  diabetes: "diabetes / insulin resistance",
  osteo: "osteoporosis",
};

const SEVERITY_WORDS = ["", "mild", "moderate", "severe"];

/** A profile line, left out entirely when the answer was not collected */
const line = (label: string, value: string | number | undefined | null | false): string | null =>
  value === undefined || value === null || value === false || value === "" ? null : `- ${label}: ${value}`;

export function buildProtocolPrompt(data: IntakeData): string {
  const symptoms = data.symptoms ?? [];
  const severity = data.severity ?? {};
  const conditions = (data.conditions ?? []).filter((c) => c !== "none");

  const topSymptoms = symptoms.map((s) => symptomLabels[s] ?? s).join(", ");

  // The assessment asks which symptom disrupts her life the most. Older orders
  // rated every symptom 1–3 instead and typed the worst one in their own words;
  // both are read here.
  const worst = data.worst_symptom
    ? symptomLabels[data.worst_symptom] ?? data.worst_symptom
    : undefined;
  const rated = symptoms
    .filter((s) => severity[s] >= 2 && s !== data.worst_symptom)
    .map((s) => `${SEVERITY_WORDS[severity[s]] ?? "notable"} ${symptomLabels[s] ?? s}`)
    .join("; ");

  const hasBreastCancerHistory = conditions.includes("breast_cancer");
  const safetyWarning = hasBreastCancerHistory
    ? "\n\nCRITICAL SAFETY: This woman has a history of breast cancer. Do NOT recommend HRT, phytoestrogens, black cohosh, red clover, or any estrogenic supplements. Focus exclusively on non-hormonal, evidence-based approaches."
    : "";

  const sleep = [
    data.sleep_hours ? `averaging ${data.sleep_hours}` : null,
    data.wake_freq ? `waking ${data.wake_freq.toLowerCase()} per night` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const profile = [
    `- Name: ${data.name}${data.age ? `, Age: ${data.age}` : ""}`,
    `- Stage: ${stageLabels[data.stage ?? "unsure"] ?? data.stage}`,
    `- Symptoms reported (${symptoms.length}): ${topSymptoms}`,
    line("Most disruptive symptom, in her words or by her choice (make this the first priority)", worst),
    line("Other severity ratings", rated),
    line("Duration", durationLabels[data.duration ?? ""] ?? data.duration),
    `- HRT status: ${hrtContext[data.hrt ?? "none"]}`,
    `- Health conditions: ${conditions.length ? conditions.map((c) => conditionLabels[c] ?? c).join(", ") : "none reported"}`,
    line("Current supplements/meds", data.current_supplements),
    line(
      "Diet style",
      data.diet && `${dietLabels[data.diet] ?? data.diet}${data.diet_quality ? `, quality self-rated ${data.diet_quality}/5` : ""}`
    ),
    line("Dietary restrictions", data.diet_restrictions),
    line("Nutrition challenges", (data.nutrition_challenges ?? []).join(", ").replace(/_/g, " ")),
    line("Activity level", data.activity && (activityLabels[data.activity] ?? data.activity)),
    line("Exercise she does or enjoys", (data.exercise ?? []).join(", ")),
    line("Sleep", sleep),
    line("Sleep disruptors", (data.sleep_disruptors ?? []).join(", ").replace(/_/g, " ")),
    line("Stress level", data.stress),
    line("Primary goals", (data.goals ?? []).join(", ").replace(/_/g, " ")),
    line("Motivation level", data.motivation),
    line("In her own words", data.free_text && `"${data.free_text}"`),
  ]
    .filter(Boolean)
    .join("\n");

  return `
You are a specialist menopause health writer creating a deeply personalized Menopause Management Protocol document for a real woman.

The tone is warm, expert, and direct — like a brilliant friend who happens to be a menopause specialist. Every recommendation must reference her specific situation. Use her name (${data.name}) throughout. Never write generic advice.

## About ${data.name}

${profile}

Only the details listed above were asked. Do not invent anything about her that is not listed (her diet quality, restrictions, sleep environment, stress, or what she has tried): where a section needs a detail you do not have, give the recommendation that fits her symptoms and stage, and say what to adjust if her situation differs.
${safetyWarning}

## Your task

Generate a complete, structured Menopause Management Protocol for ${data.name}.

Return ONLY a valid JSON object with no markdown, no backticks, no preamble, no explanation. Just the raw JSON.

The JSON must follow this exact structure:

{
  "cover": {
    "stage": "string — e.g. 'Late Perimenopause'",
    "duration": "string — e.g. '2 years'",
    "focus_areas": number,
    "plan_weeks": number,
    "fingerprint_scores": [array of 8 integers 1–10, in this order: hot_flashes, night_sweats, sleep, weight, mood_anxiety, brain_fog, fatigue, libido]
  },
  "whats_happening": {
    "headline": "string — personalised to her stage and symptoms",
    "summary": "string — 3–4 sentences explaining exactly what is happening hormonally for HER, referencing her specific symptom cluster",
    "key_callout": "string — one powerful insight specific to her situation",
    "mechanisms": [
      { "number": "01", "title": "string", "body": "string — 2–3 sentences", "tag": "string" }
    ]
  },
  "nutrition": {
    "headline": "string",
    "profile_callout": "string — references her specific diet style, quality rating, and top challenges",
    "key_insight": "string — the single highest-impact dietary change for HER symptoms, with concrete example and expected timeline",
    "foods": [
      { "name": "string", "why": "string — one sentence tied to her symptoms", "examples": ["5 foods"] }
    ],
    "reduce_note": "string — what to reduce and why, personalised to her diet style"
  },
  "sleep": {
    "headline": "string",
    "pattern_callout": "string — names her specific disruption pattern and its hormonal cause",
    "steps": [
      { "week_range": "string", "title": "string", "body": "string — 3–4 sentences, specific and actionable" }
    ]
  },
  "movement": {
    "headline": "string",
    "reframe_callout": "string — personalised to her current activity level and what needs to change",
    "recommendations": [
      { "priority": "string", "title": "string", "body": "string — 2–3 sentences", "tag": "string" }
    ]
  },
  "supplements": {
    "headline": "string",
    "safety_note": "string — reference her specific conditions if any",
    "stack": [
      { "name": "string", "dose": "string", "benefit": "string — tied to her symptoms", "timing": "string", "priority": "high | medium | supportive" }
    ]
  },
  "daily_rhythm": {
    "headline": "string",
    "intro": "string — one sentence about why timing matters for her hormonal pattern",
    "schedule": [
      { "time": "string", "title": "string", "desc": "string — specific and actionable" }
    ]
  },
  "doctors_brief": {
    "intro": "string — empowering, references her experience if she mentioned dismissal",
    "symptoms_to_discuss": ["specific symptom descriptions with severity and duration"],
    "hrt_questions": ["questions about HRT — omit if breast cancer history"],
    "non_hormonal_options": ["specific non-hormonal treatments to ask about"],
    "tests_to_request": ["specific blood tests and scans"],
    "closing_note": "string — one sentence of encouragement"
  }
}
`.trim();
}
