import fs from "fs";
import path from "path";
import { IntakeData } from "@/types/intake";
import { ProtocolData } from "@/types/protocol";
import { SYMPTOMS, priorityLabel } from "./quiz";

// Turns a buyer's generated plan into her hosted Protocol page.
//
// templates/protocol.html holds the styles, the cover's frame, the footer and the supplement
// guide. Every other part is marked there (<!--BEGIN:name--> … <!--END:name-->) and built here
// from her own plan: nothing she reads between those markers comes from the sample in the file.
//
// A plan is the model's JSON as stored on the order, so nothing in it is trusted: every string
// is escaped, every list may be missing, and a section with nothing to show is left out.

/** What is known about the order itself, for the cover. */
export interface ProtocolOrder {
  id?: string | null;
  /** When the Protocol was written. */
  issued?: string | Date | null;
}

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * The brand uses no long dash and calls this her plan, never a protocol. The model sometimes
 * slips, and plans already stored were written before that: both are put right when shown.
 */
const houseStyle = (value: string): string =>
  value
    .trim()
    .replace(/^[—–]\s*|\s*[—–]$/g, "")
    .replace(/(\d[^\s—–]{0,2})(?:\s*–\s*|—)(?=\d)/g, "$1 to ") // "1–2 weeks", "2am–4am"
    .replace(/\s*—\s*|\s+–\s+/g, ", ")
    .replace(/–/g, "-")
    .replace(/\bprotocol(s?)\b/g, "plan$1")
    .replace(/\bProtocol(s?)\b/g, "Plan$1");

/** A string from the plan, escaped. The model's **bold** is the one piece of formatting kept. */
const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number"
    ? escapeHtml(houseStyle(String(value))).replace(/\*\*([^*]+?)\*\*/g, "<strong>$1</strong>")
    : "";

/** A list from the plan: its entries that are objects, or nothing. */
const items = <T extends object>(value: T[] | undefined | null): Partial<T>[] =>
  Array.isArray(value) ? value.filter((v): v is T => Boolean(v) && typeof v === "object") : [];

/** A list of plain strings from the plan, empty ones dropped. */
const lines = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(text).filter(Boolean) : [];

const pad = (n: number): string => String(n).padStart(2, "0");

/** Replaces one marked part of the template. A function, so "$" in her text is left alone. */
function fill(html: string, name: string, content: string): string {
  const marked = new RegExp(`<!--BEGIN:${name}-->[\\s\\S]*?<!--END:${name}-->`);
  if (!marked.test(html)) throw new Error(`Protocol template has no "${name}" part`);
  return html.replace(marked, () => content);
}

function header(icon: string, tone: string, eyebrow: string, title: string, sub: string): string {
  return `    <div class="sec-header">
      <div class="sec-icon ${tone}">${icon}</div>
      <div class="sec-meta">
        <p class="sec-eyebrow">${eyebrow}</p>
        <h2>${title}</h2>
        ${sub ? `<p>${sub}</p>` : ""}
      </div>
    </div>`;
}

const callout = (tone: string, label: string, body: string): string =>
  body
    ? `    <div class="callout ${tone}">
      <p class="callout-label">${label}</p>
      <p>${body}</p>
    </div>`
    : "";

const paragraph = (body: string): string => (body ? `    <p class="body-text">${body}</p>` : "");

const page = (parts: string[]): string =>
  `<div class="page">\n${parts.filter(Boolean).join("\n\n")}\n  </div>`;

// ── The sections, in the order they are read ──

const TAG_TONES = ["rose", "plum", "amber", "sage"];

function whatsHappening(protocol: ProtocolData, toc: string): string {
  const s = protocol.whats_happening ?? ({} as Partial<ProtocolData["whats_happening"]>);
  const cards = items(s.mechanisms)
    .filter((m) => m.title || m.body)
    .map(
      (m, i) => `      <div class="protocol-card">
        <p class="card-number">MECHANISM ${pad(i + 1)}</p>
        <h4>${text(m.title)}</h4>
        <p>${text(m.body)}</p>
        ${m.tag ? `<span class="card-tag tag-${TAG_TONES[i % TAG_TONES.length]}">${text(m.tag)}</span>` : ""}
      </div>`
    );
  return page([
    header("🧬", "rose", "Understanding your body", "What's Happening Right Now", text(s.headline)),
    paragraph(text(s.summary)),
    callout("rose", "The key insight for you", text(s.key_callout)),
    cards.length ? `    <div class="protocol-grid">\n${cards.join("\n")}\n    </div>` : "",
    toc,
  ]);
}

function nutrition(protocol: ProtocolData): string {
  const s = protocol.nutrition;
  if (!s) return "";
  const cards = items(s.foods)
    .filter((f) => f.name)
    .map(
      (f) => `      <div class="nutrient-card">
        <h5>${text(f.name)}</h5>
        <p class="why">${text(f.why)}</p>
        <div class="food-tags">
${lines(f.examples).map((e) => `          <span class="food-tag">${e}</span>`).join("\n")}
        </div>
      </div>`
    );
  return page([
    header("🥗", "amber", "Part 01 · Nutrition", "Eating for Your Hormones", text(s.headline)),
    callout("amber", "Your Nutrition Profile", text(s.profile_callout)),
    cards.length ? `    <div class="nutrient-grid">\n${cards.join("\n")}\n    </div>` : "",
    callout("sage", "The one swap that matters most for you", text(s.key_insight)),
    paragraph(text(s.reduce_note)),
  ]);
}

const DOT_TONES = ["rose", "sage", "amber"];

function sleep(protocol: ProtocolData): string {
  const s = protocol.sleep;
  if (!s) return "";
  const steps = items(s.steps)
    .filter((step) => step.title || step.body)
    .map(
      (step, i) => `      <div class="tl-item">
        <div class="tl-dot ${DOT_TONES[i % DOT_TONES.length]}">${i + 1}</div>
        <div class="tl-content">
          <p class="tl-week">${text(step.week_range)}</p>
          <p class="tl-title">${text(step.title)}</p>
          <p class="tl-desc">${text(step.body)}</p>
        </div>
      </div>`
    );
  return page([
    header("🌙", "plum", "Part 02 · Sleep", "Sleep Rescue Plan", text(s.headline)),
    callout("plum", "Your sleep pattern", text(s.pattern_callout)),
    steps.length ? `    <div class="timeline">\n${steps.join("\n")}\n    </div>` : "",
  ]);
}

function movement(protocol: ProtocolData): string {
  const s = protocol.movement;
  if (!s) return "";
  const cards = items(s.recommendations)
    .filter((r) => r.title || r.body)
    .map((r, i) => {
      // Something to do less of is set apart from the things to do.
      const limiting = /limit|reduce|avoid|less|pause/i.test(String(r.priority ?? ""));
      const tone = limiting ? "amber" : i % 2 ? "plum" : "sage";
      return `      <div class="protocol-card">
        <p class="card-number">${text(String(r.priority ?? "").toUpperCase()) || `PRIORITY ${pad(i + 1)}`}</p>
        <h4>${text(r.title)}</h4>
        <p>${text(r.body)}</p>
        ${r.tag ? `<span class="card-tag tag-${tone}">${text(r.tag)}</span>` : ""}
      </div>`;
    });
  return page([
    header("🏃‍♀️", "sage", "Part 03 · Movement", "Movement Strategy", text(s.headline)),
    callout("sage", "What needs to change for you", text(s.reframe_callout)),
    cards.length ? `    <div class="protocol-grid">\n${cards.join("\n")}\n    </div>` : "",
  ]);
}

function dailyRhythm(protocol: ProtocolData): string {
  const s = protocol.daily_rhythm;
  if (!s) return "";
  const rows = items(s.schedule)
    .filter((r) => r.title || r.desc)
    .map(
      (r) => `      <div class="rhythm-item">
        <span class="rhythm-time">${text(r.time)}</span>
        <div class="rhythm-content">
          <p class="rhythm-title">${text(r.title)}</p>
          <p class="rhythm-desc">${text(r.desc)}</p>
        </div>
      </div>`
    );
  if (!rows.length) return "";
  return page([
    header("🕐", "amber", "Part 05 · Daily Structure", "Your Symptom-Optimised Day", text(s.headline)),
    paragraph(text(s.intro)),
    `    <div class="rhythm-list">\n${rows.join("\n")}\n    </div>`,
  ]);
}

// A hormone treatment has no place in a list headed "non-hormonal". The prompt forbids it;
// this drops any that slips through, whatever her history. Only the option's name is tested
// (the text before its explanation), so "works without estrogen" does not remove an option.
const HORMONE = /\b(o?estrogens?|o?estradiol|o?estriol|dhea|prasterone|testosterone|progest\w*|tibolone|hrt)\b/i;
const isHormone = (option: unknown): boolean => typeof option === "string" && HORMONE.test(option.split(/[:—–]| - /)[0]);

function doctorsBrief(intake: IntakeData, protocol: ProtocolData): string {
  const s = protocol.doctors_brief;
  if (!s) return "";
  // A list she has nothing in is left out: no HRT questions after breast cancer, for one.
  const block = (label: string, list: unknown): string => {
    const entries = lines(list);
    return entries.length
      ? `      <div class="brief-section">
        <p class="brief-label">${label}</p>
        <ul>
${entries.map((e) => `          <li>${e}</li>`).join("\n")}
        </ul>
      </div>`
      : "";
  };
  const blocks = [
    block("Primary symptoms to discuss", s.symptoms_to_discuss),
    block("Questions to ask about HRT", s.hrt_questions),
    block("Non-hormonal prescription options to ask about", (s.non_hormonal_options ?? []).filter((o) => !isHormone(o))),
    block("Tests worth requesting", s.tests_to_request),
  ].filter(Boolean);

  const who = [text(intake.name), intake.age ? text(intake.age) : ""].filter(Boolean).join(", ");
  const stage = text(protocol.cover?.stage);
  const summary = ["Patient Summary", [who, stage].filter(Boolean).join(" · ")].filter(Boolean).join(": ");

  return page([
    header(
      "🩺",
      "plum",
      "Part 06 · Advocacy",
      "Your Doctor's Brief",
      text(s.intro) ||
        "Take this to your next appointment: your symptoms summarized, your options laid out, your questions ready"
    ),
    blocks.length
      ? `    <div class="doc-brief">
      <h3>${summary}</h3>

${blocks.join("\n\n")}
    </div>`
      : "",
    callout(
      "sage",
      "Remember",
      `You are allowed to ask for a referral to a <strong>menopause specialist</strong> (not just your GP). In many countries, dedicated menopause clinics exist, and a specialist visit is often the fastest path to the right treatment. You don't have to accept "this is just menopause" as the end of the conversation.`
    ),
    paragraph(text(s.closing_note)),
  ]);
}

// ── The cover ──

/**
 * Her own answers, never the model's: the symptom she called hardest to live with, then the
 * others she picked, in her order. The assessment does not ask how strong each one is, so
 * nothing here is scored. Left out when the order holds no symptom we know.
 */
function toldUs(intake: IntakeData): string {
  const priority = priorityLabel(intake);
  const others = (intake.symptoms ?? [])
    .map((v) => SYMPTOMS.find((s) => s.v === v))
    .map((s) => s && (s.short ?? s.l))
    .filter((label): label is string => Boolean(label) && label !== priority);
  if (!priority && !others.length) return "";
  return `<div class="told">
${
  priority
    ? `        <div class="told-priority">
          <p class="told-label">Your one priority</p>
          <strong>${escapeHtml(priority)}</strong>
        </div>`
    : ""
}
${
  others.length
    ? `        <p class="told-label">${priority ? "You also told us about" : "You told us about"}</p>
        <ul class="told-list">
${others.map((label) => `          <li>${escapeHtml(label)}</li>`).join("\n")}
        </ul>`
    : ""
}
      </div>`;
}

function coverMeta(protocol: ProtocolData): string {
  const cover = protocol.cover ?? ({} as Partial<ProtocolData["cover"]>);
  const weeks = Number(cover.plan_weeks) || 0;
  const areas = Number(cover.focus_areas) || 0;
  const cell = (value: string, key: string): string =>
    value ? `<div class="cover-meta-item"><span class="val">${value}</span><span class="key">${key}</span></div>` : "";
  return [
    cell(text(cover.stage), "Stage"),
    cell(text(cover.duration), "Duration"),
    cell(areas ? String(areas) : "", "Focus areas"),
    cell(weeks ? `${weeks} wk` : "", "Plan length"),
  ]
    .filter(Boolean)
    .join("\n        ");
}

function documentId(order: ProtocolOrder): string {
  const out: string[] = [];
  const id = String(order.id ?? "").replace(/[^0-9a-f]/gi, "");
  if (id) out.push(`REF: BL-${id.slice(0, 8).toUpperCase()}`);
  const issued = order.issued ? new Date(order.issued) : null;
  if (issued && !Number.isNaN(issued.getTime())) {
    const date = issued.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    out.push(`ISSUED: ${date.toUpperCase()}`);
  }
  out.push("VERSION 1.0");
  return out.join("<br>\n        ");
}

/** The list of what is inside, naming only the sections her Protocol has. */
function contents(protocol: ProtocolData, present: Record<string, boolean>): string {
  const weeks = Number(protocol.cover?.plan_weeks) || 0;
  const entries: [string, string, boolean][] = [
    ["01", "Nutrition Plan", present.nutrition],
    ["02", "Sleep Rescue Plan", present.sleep],
    ["03", "Movement Strategy", present.movement],
    ["04", "Supplement Evidence Guide", true],
    ["05", "Daily Symptom Rhythm", present.daily_rhythm],
    ["06", "Your Doctor's Brief", present.doctors_brief],
  ];
  return `    <!-- Table of Contents -->
    <div class="sec-header" style="margin-top: 36px;">
      <div class="sec-meta">
        <p class="sec-eyebrow">What's inside your plan</p>
        <h2>Your ${weeks ? `${weeks}-Week ` : ""}Roadmap</h2>
      </div>
    </div>
    <div class="toc">
${entries
  .filter(([, , shown]) => shown)
  .map(([n, label]) => `      <div class="toc-item"><span class="toc-num">${n}</span><span class="toc-text">${label}</span></div>`)
  .join("\n")}
    </div>`;
}

/**
 * The "For you" note on the supplement guide. The guide itself is fixed text in the template,
 * the same for every woman and without doses; this note is the only part that changes, and
 * it is put together here from her answers, never written by the model.
 */
export function supplementNote(intake: IntakeData): string {
  const conditions = intake.conditions ?? [];
  const notes: string[] = [];

  if (conditions.includes("breast_cancer")) {
    notes.push(
      "<strong>You told us you have a history of breast cancer.</strong> Do not start soy isoflavones, red clover, black cohosh or any “hormone balance” product without your oncology team’s agreement, and avoid St John’s wort if you take tamoxifen."
    );
  }
  if (conditions.includes("thyroid")) {
    notes.push(
      "<strong>You told us you have a thyroid condition.</strong> Calcium, iron and magnesium can block thyroid medication when taken close to it, and ashwagandha can change thyroid hormone levels. Ask your pharmacist about timing before you add anything."
    );
  }
  if (conditions.includes("cardio")) {
    notes.push(
      "<strong>You told us you have cardiovascular disease.</strong> If you take blood thinners or heart medication, check omega-3, vitamin E and St John’s wort with your pharmacist before you start them."
    );
  }
  if (conditions.includes("diabetes")) {
    notes.push(
      "<strong>You told us you have diabetes or insulin resistance.</strong> Some supplements affect blood sugar, so check with whoever manages your diabetes before you add one."
    );
  }
  if (conditions.includes("osteo")) {
    notes.push(
      "<strong>You told us you have osteoporosis.</strong> Vitamin D and calcium matter most for you, but the amounts should come from the clinician looking after your bones, particularly if you take osteoporosis medication."
    );
  }
  if (intake.hrt === "prescribed" || intake.hrt === "bioidentical") {
    notes.push(
      "<strong>You are using hormone therapy.</strong> Tell your prescriber about any supplement you take or plan to take."
    );
  }

  notes.push(
    notes.length
      ? "We did not ask which medicines you take, so the “Check first if” column applies to you as well. Show this page to your pharmacist."
      : "We did not ask which medicines you take, so read the “Check first if” column before you buy anything, and show this page to your pharmacist."
  );
  return notes.join("</p>\n      <p>");
}

/**
 * Put a buyer's plan into the HTML template. Returns a complete, standalone HTML document.
 */
export function fillProtocolTemplate(
  template: string,
  intake: IntakeData,
  protocol: ProtocolData,
  order: ProtocolOrder = {}
): string {
  const name = text(intake.name);
  const sections = {
    nutrition: nutrition(protocol),
    sleep: sleep(protocol),
    movement: movement(protocol),
    daily_rhythm: dailyRhythm(protocol),
    doctors_brief: doctorsBrief(intake, protocol),
  };
  const present = Object.fromEntries(Object.entries(sections).map(([key, html]) => [key, Boolean(html)]));

  let html = template;
  html = fill(html, "title", `${name ? `${name}'s ` : "Your "}Personalized 6-Week Plan`);
  html = fill(html, "document_id", documentId(order));
  html = fill(
    html,
    "cover_name",
    name ? `Prepared for ${[name, intake.age ? text(intake.age) : ""].filter(Boolean).join(", ")}` : ""
  );
  html = fill(html, "told_us", toldUs(intake));
  html = fill(html, "cover_meta", coverMeta(protocol));
  html = fill(html, "whats_happening", whatsHappening(protocol, contents(protocol, present)));
  for (const [key, section] of Object.entries(sections)) html = fill(html, key, section);
  html = fill(html, "supplement_note", supplementNote(intake));
  return html;
}

/** Read the protocol HTML template from disk. */
export function loadProtocolTemplate(): string {
  const templatePath = path.join(process.cwd(), "templates", "protocol.html");
  return fs.readFileSync(templatePath, "utf-8");
}

/**
 * Render the full hosted protocol page for a given order, live from the
 * stored protocol data. Used by the /plan/[token] route.
 */
export function renderProtocolPage(intake: IntakeData, protocol: ProtocolData, order: ProtocolOrder = {}): string {
  return fillProtocolTemplate(loadProtocolTemplate(), intake, protocol, order);
}
