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
  regular: "not established: her periods are still regular (see \"Her stage\" below)",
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
  "6_12": "6 to 12 months",
  "1_3yr": "1 to 3 years",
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
  mod: "moderate (2 to 3 times a week)",
  active: "active (4 to 5 times a week)",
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
  // rated every symptom 1 to 3 instead and typed the worst one in their own words;
  // both are read here.
  const worst = data.worst_symptom
    ? symptomLabels[data.worst_symptom] ?? data.worst_symptom
    : undefined;
  const rated = symptoms
    .filter((s) => severity[s] >= 2 && s !== data.worst_symptom)
    .map((s) => `${SEVERITY_WORDS[severity[s]] ?? "notable"} ${symptomLabels[s] ?? s}`)
    .join("; ");

  // Regular periods: nothing she told us establishes a stage, and what she feels has other causes.
  const stageNote =
    data.stage === "regular"
      ? `\n\n## Her stage\nHer periods are still regular, so her stage is not established. What she describes is consistent with the years leading into perimenopause, which can begin while periods are regular, but it has other common causes too: a thyroid problem, low iron, depression, an anxiety disorder, or lost sleep itself. Never state as a fact that she is in perimenopause: write "may be", "is consistent with", "can be an early sign of". Set cover.stage to "Possible early perimenopause". Say once, kindly, that feeling this way is common at this point and worth taking seriously whatever the cause. In the Doctor's Brief, tests_to_request must include the checks that rule out those other causes (thyroid function, a full blood count and ferritin), and one entry must say that a hormone blood test cannot confirm or rule out perimenopause because levels swing from day to day.`
      : "";
  const hasBreastCancerHistory = conditions.includes("breast_cancer");
  const safetyWarning = hasBreastCancerHistory
    ? "\n\nCRITICAL SAFETY: This woman has a history of breast cancer. Do NOT recommend or suggest asking about HRT, any other hormone treatment (vaginal or local estrogen and DHEA included) or concentrated phytoestrogens: hormone questions are for her oncology team. Focus exclusively on non-hormonal, evidence-based approaches."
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
You are a specialist menopause health writer creating a deeply personalized 6-week perimenopause and menopause plan for a real woman.

The tone is warm, expert, and direct, like a brilliant friend who happens to be a menopause specialist. Every recommendation must reference her specific situation. Write to her directly as "you" in every section, the Doctor's Brief included: she is the reader, so never refer to her in the third person ("she", "her", "${data.name} should…"). Use her name (${data.name}) now and then, at most once in a section. Never write generic advice.

## About ${data.name}

${profile}

Only the details listed above were asked. Do not invent anything about her that is not listed (her diet quality, restrictions, sleep environment, stress, or what she has tried): where a section needs a detail you do not have, give the recommendation that fits her symptoms and stage, and say what to adjust if her situation differs.
${safetyWarning}${stageNote}

## Supplements

Do not recommend, name or dose any supplement, vitamin, mineral, herb or over-the-counter remedy anywhere in this document, including the daily schedule. The plan carries a fixed supplement evidence guide that is the same for every woman. Where a nutrient matters, name the foods that provide it. If she listed supplements or medicines she already takes, do not comment on them beyond telling her to review them with her doctor or pharmacist.

## Your task

Generate a complete, structured 6-week plan for ${data.name}.

Return ONLY a valid JSON object with no markdown, no backticks, no preamble, no explanation. Just the raw JSON.

Every section below is shown to her as written: nothing is filled in around it, so each one must stand on its own and be about her.

Write in American English (estrogen, fiber). Never use an em dash or an en dash: write a comma, a colon or two sentences, and "2 to 4" for a range. Call this document "your plan", never a protocol. Every string is plain text: no HTML and no markdown, except **bold** around at most one key phrase in a paragraph. Each "headline" is one short line of at most 12 words, shown under the section's title. Keep to the number of entries asked for in each list: the page is laid out for them.

The JSON must follow this exact structure:

{
  "cover": {
    "stage": "string: e.g. 'Late Perimenopause'",
    "duration": "string: e.g. '2 years'",
    "focus_areas": number,
    "plan_weeks": 6,
    "fingerprint_scores": [array of 8 integers 1 to 10, in this order: hot_flashes, night_sweats, sleep, weight, mood_anxiety, brain_fog, fatigue, libido]
  },
  "whats_happening": {
    "headline": "string: personalised to her stage and symptoms",
    "summary": "string: 3 to 4 sentences explaining exactly what is happening hormonally for HER, referencing her specific symptom cluster",
    "key_callout": "string: one powerful insight specific to her situation",
    "mechanisms": [
      exactly 4 entries, the ones that explain HER symptoms: { "number": "01", "title": "string", "body": "string: 2 to 3 sentences", "tag": "string: 1 to 3 words, e.g. 'Sleep + anxiety'" }
    ]
  },
  "nutrition": {
    "headline": "string",
    "profile_callout": "string: references her specific diet style, quality rating, and top challenges",
    "key_insight": "string: the single highest-impact dietary change for HER symptoms, with concrete example and expected timeline",
    "foods": [
      exactly 6 entries, each a group of foods that fits her diet style: { "name": "string: the group, e.g. 'Magnesium-rich foods'", "why": "string: one sentence tied to her symptoms", "examples": ["4 or 5 foods"] }
    ],
    "reduce_note": "string: what to reduce and why, personalised to her diet style"
  },
  "sleep": {
    "headline": "string",
    "pattern_callout": "string: names her specific disruption pattern and its hormonal cause",
    "steps": [
      exactly 4 entries, in the order she should take them up, spread over weeks 1 to 6: { "week_range": "string: e.g. 'Weeks 1 to 2 · Environment'", "title": "string", "body": "string: 3 to 4 sentences, specific and actionable" }
    ]
  },
  "movement": {
    "headline": "string",
    "reframe_callout": "string: personalised to her current activity level and what needs to change",
    "recommendations": [
      exactly 4 entries: { "priority": "string: 'PRIORITY 01', 'PRIORITY 02'… or 'LIMIT THIS' for something to do less of", "title": "string", "body": "string: 2 to 3 sentences", "tag": "string: 1 to 4 words, e.g. '30 to 45 min sessions'" }
    ]
  },
  "daily_rhythm": {
    "headline": "string",
    "intro": "string: one sentence about why timing matters for her hormonal pattern",
    "schedule": [
      8 to 10 entries from waking to bedtime, consistent with the sections above: { "time": "string: 24-hour, e.g. '06:30'", "title": "string", "desc": "string: 1 to 2 sentences, specific and actionable" }
    ]
  },
  "doctors_brief": {
    "intro": "string: one or two sentences, empowering, references her experience if she mentioned dismissal",
    "symptoms_to_discuss": ["3 to 6 entries: HER symptoms only, each with what she reported about severity and duration"],
    "hrt_questions": ["3 or 4 questions about HRT that fit her HRT status, or an empty array if she has a history of breast cancer"],
    "non_hormonal_options": ["2 to 4 specific non-hormonal treatments to ask about, relevant to her symptoms. Never a hormone in any form: no estrogen (vaginal or local estrogen included), DHEA or prasterone, testosterone, progesterone or tibolone"],
    "tests_to_request": ["3 to 5 specific blood tests and scans, each with a few words on why"],
    "closing_note": "string: one sentence of encouragement"
  }
}
`.trim();
}
