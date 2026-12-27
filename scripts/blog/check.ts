/**
 * Checks every blog post before it is pushed: front matter, dates, length and structure
 * for its template, the picture on disk, links, sources, Bloomia's rules for health
 * content (no diagnosis, no promise, no dose, no brand, nothing to buy, a doctor line,
 * no mention of AI) and the editorial plan. Problems that must be fixed are printed with
 * "x" and make the script exit with 1; advice is printed with "!" and does not. When all
 * is well the last line printed is "OK".
 *
 *   npx tsx scripts/blog/check.ts            (every post, and the plan)
 *   npx tsx scripts/blog/check.ts <slug>     (one post, and the plan)
 *
 * It needs no key and no network. The rules are explained in content/blog/STYLE-GUIDE.md
 * and content/blog/README.md. A script cannot read meaning: passing this check does not
 * make a post true, kind or useful. It only catches what can be caught by pattern.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import {
  ASSESSMENT_PATH,
  CATEGORIES,
  DEFAULT_FORMAT,
  FORMATS,
  IMAGE_HEIGHT,
  IMAGE_STYLES,
  IMAGE_WIDTH,
  type BlogFormat,
} from "../../lib/blog";

const ROOT = process.cwd();
const POSTS_DIR = path.join(ROOT, "content/blog/posts");
const PLAN_FILE = path.join(ROOT, "content/blog/editorial-plan.json");

/** Pages of the site a post may link to, besides posts and topics. Each must exist in app/. */
const SITE_PAGES: Record<string, string> = {
  "/": "app/page.tsx",
  "/assessment": "app/assessment/page.tsx",
  "/blog": "app/blog/page.tsx",
  "/privacy": "app/privacy/page.tsx",
};
/** Addresses under /blog that are not posts. */
const RESERVED_SLUGS = ["page", "category", "rss"];
const OWN_SITE = /(^|\.)getbloomia\.com$/;

/** What each template of the style guide must reach. `aim` only produces advice. */
interface Template {
  minWords: number;
  aimWords: [number, number];
  minSections: number;
  aimSections: [number, number];
  /** What the reader must be able to follow: a table, numbered steps, either, or nothing. */
  needs: "table" | "steps" | "either" | "none";
  /** Whether the post must have its own "When to see a doctor" section. */
  doctorSection: boolean;
}
const TEMPLATES: Record<BlogFormat, Template> = {
  symptom: { minWords: 1000, aimWords: [1300, 2000], minSections: 4, aimSections: [5, 8], needs: "either", doctorSection: true },
  question: { minWords: 900, aimWords: [1100, 1800], minSections: 4, aimSections: [4, 7], needs: "either", doctorSection: true },
  "how-to": { minWords: 900, aimWords: [1100, 1800], minSections: 4, aimSections: [4, 7], needs: "steps", doctorSection: false },
  comparison: { minWords: 1200, aimWords: [1500, 2400], minSections: 4, aimSections: [5, 8], needs: "table", doctorSection: true },
  glossary: { minWords: 600, aimWords: [700, 1200], minSections: 3, aimSections: [3, 5], needs: "none", doctorSection: false },
};

// ── Sources ───────────────────────────────────────────────────────────────

/** Guidelines and position statements. */
const GUIDELINE_SOURCES = [
  "menopause.org", "acog.org", "nice.org.uk", "endocrine.org", "imsociety.org", "thebms.org.uk",
  "uspreventiveservicestaskforce.org", "aasm.org", "heart.org", "acc.org", "aafp.org", "psychiatry.org", "sleepfoundation.org",
];
/** Public health bodies. ".gov" covers NIH (and so PubMed), CDC, FDA, the Office on Women's Health and MedlinePlus. */
const PUBLIC_HEALTH_SOURCES = [".gov", "nhs.uk", "nhsinform.scot", "who.int", "canada.ca", "health.gov.au", "healthdirect.gov.au"];
/** Patient pages of major clinics and medical schools. */
const CLINIC_SOURCES = [
  "mayoclinic.org", "clevelandclinic.org", "hopkinsmedicine.org", "health.harvard.edu", "massgeneral.org", "mskcc.org",
  "uclahealth.org", "ucsfhealth.org", "pennmedicine.org", "yalemedicine.org", "stanfordhealthcare.org", "mdanderson.org", ".edu",
];
/** Where a study is cited: its PubMed record first, or the journal itself. */
const STUDY_SOURCES = [
  "pubmed.ncbi.nlm.nih.gov", "pmc.ncbi.nlm.nih.gov", "ncbi.nlm.nih.gov", "jamanetwork.com", "nejm.org", "thelancet.com", "bmj.com",
  "cochranelibrary.com", "cochrane.org", "doi.org", "academic.oup.com", "journals.lww.com", "nature.com", "sciencedirect.com",
  "link.springer.com", "onlinelibrary.wiley.com", "tandfonline.com", "ahajournals.org", "acpjournals.org",
];
/** Never a source: sellers, telehealth brands, other blogs and content sites, forums, social platforms, shorteners. */
const REFUSED_SOURCES = [
  "amazon.com", "amzn.to", "walmart.com", "target.com", "iherb.com", "gnc.com", "vitaminshoppe.com",
  "hellobonafide.com", "amberen.com", "estroven.com", "kindra.com", "womaness.com", "opositiv.com", "equelle.com",
  "joinmidi.com", "myalloy.com", "evernow.com", "gennev.com", "honehealth.com", "elektrahealth.com", "forhers.com", "hims.com",
  "winona.com", "bywinona.com", "ro.co", "noom.com", "weightwatchers.com", "flo.health", "balance-menopause.com", "welltory.com",
  "healthline.com", "webmd.com", "verywellhealth.com", "medicalnewstoday.com", "everydayhealth.com", "prevention.com",
  "womenshealthmag.com", "goodhousekeeping.com", "yahoo.com", "msn.com", "wikipedia.org",
  "substack.com", "medium.com", "wordpress.com", "blogspot.com", "reddit.com", "mumsnet.com", "quora.com",
  "facebook.com", "instagram.com", "tiktok.com", "youtube.com", "youtu.be", "x.com", "twitter.com", "pinterest.com",
  "bit.ly", "tinyurl.com", "linktr.ee", "geni.us", "shareasale.com", "go.redirectingat.com",
];
const onList = (host: string, list: string[]) =>
  list.some((d) => (d.startsWith(".") ? host.endsWith(d) : host === d || host.endsWith(`.${d}`)));
const isStudyHost = (host: string) => onList(host, STUDY_SOURCES);
const isAccepted = (host: string) =>
  onList(host, GUIDELINE_SOURCES) || onList(host, PUBLIC_HEALTH_SOURCES) || onList(host, CLINIC_SOURCES) || isStudyHost(host);

/** Tracking and affiliate marks in an address: a post earns nothing from a link. */
const AFFILIATE = /[?&](tag|ref|ref_|aff|aff_id|affid|affiliate|affiliate_id|partner|partnerid|subid|sub_id|clickid|irclickid|irgwc|cjevent|awc|sscid|fbclid|gclid|msclkid|utm_[a-z]+)=/i;

// ── The plan and the posts ────────────────────────────────────────────────

const POST_KEYS = [
  "title", "seoTitle", "description", "date", "updated", "category", "format", "keyword",
  "hero", "images", "summary", "faq", "sources",
];
const PLAN_KEYS = [
  "order", "slug", "title", "category", "primary", "secondary", "volume", "kd", "brief", "status",
  "format", "publishedOn", "droppedWhy",
];
const PLAN_STATUSES = ["planned", "published", "dropped"];

const errors: string[] = [];
const warnings: string[] = [];
const err = (where: string, msg: string) => errors.push(`x ${where}: ${msg}`);
const warn = (where: string, msg: string) => warnings.push(`! ${where}: ${msg}`);

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isoOf = (value: unknown) => (value instanceof Date ? value.toISOString().slice(0, 10) : String(value ?? ""));
/** A date as it is typed in the front matter: YAML quietly turns February 30 into March 2. */
function typedDate(raw: string, field: string, parsed: unknown) {
  const typed = raw.match(new RegExp(`^${field}:[ \\t]*["']?([^"'\\s#]+)`, "m"))?.[1];
  return typed ?? isoOf(parsed);
}
const wordsIn = (text: string) => text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
const formatOf = (value: unknown): BlogFormat => ((FORMATS as readonly unknown[]).includes(value) ? (value as BlogFormat) : DEFAULT_FORMAT);

interface PlanItem {
  order: number;
  slug: string;
  title: string;
  category: string;
  primary: string;
  secondary: string[];
  volume: number | null;
  kd: number | null;
  brief: string;
  status: "planned" | "published" | "dropped";
  format?: BlogFormat;
  publishedOn?: string;
  droppedWhy?: string;
}

function readPlan(): PlanItem[] {
  const where = "editorial-plan.json";
  if (!existsSync(PLAN_FILE)) {
    err(where, "content/blog/editorial-plan.json does not exist (an empty plan is the two characters [])");
    return [];
  }
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(PLAN_FILE, "utf8"));
  } catch (e) {
    err(where, `is not valid JSON: ${(e as Error).message}`);
    return [];
  }
  if (!Array.isArray(raw)) {
    err(where, "must be a JSON array of topics");
    return [];
  }

  const items: PlanItem[] = [];
  const slugs = new Set<string>();
  const orders = new Set<number>();
  const keywords = new Map<string, string>();
  raw.forEach((entry, index) => {
    const at = `${where} [${index}]${entry && typeof entry.slug === "string" ? ` ${entry.slug}` : ""}`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return err(at, "must be an object");
    const e = entry as Record<string, unknown>;
    const before = errors.length;

    for (const key of Object.keys(e)) if (!PLAN_KEYS.includes(key)) warn(at, `unknown field "${key}" (fields: ${PLAN_KEYS.join(", ")})`);
    if (!Number.isInteger(e.order) || (e.order as number) < 1) err(at, "order must be a whole number from 1");
    else if (orders.has(e.order as number)) err(at, `order ${e.order} is used twice`);
    else orders.add(e.order as number);
    if (typeof e.slug !== "string" || !SLUG.test(e.slug)) err(at, "slug must be lowercase words joined by hyphens");
    else if (RESERVED_SLUGS.includes(e.slug)) err(at, `slug "${e.slug}" is reserved`);
    else if (slugs.has(e.slug)) err(at, `slug "${e.slug}" is used twice`);
    else slugs.add(e.slug);
    if (typeof e.title !== "string" || !e.title.trim()) err(at, "title is missing");
    else if (e.title.length > 70) err(at, `title is ${e.title.length} characters (max 70)`);
    if (!CATEGORIES.some((c) => c.slug === e.category)) err(at, `category "${e.category}" is not one of: ${CATEGORIES.map((c) => c.slug).join(", ")}`);
    if (typeof e.primary !== "string" || !e.primary.trim()) err(at, "primary (the main keyword) is missing");
    else {
      const key = e.primary.trim().toLowerCase();
      if (keywords.has(key)) warn(at, `primary keyword "${e.primary}" is also the primary of ${keywords.get(key)}: two posts would compete`);
      else keywords.set(key, String(e.slug));
    }
    if (!Array.isArray(e.secondary) || e.secondary.some((k) => typeof k !== "string" || !k.trim())) err(at, "secondary must be an array of keywords (it may be empty)");
    for (const field of ["volume", "kd"] as const) {
      const v = e[field];
      if (!(v === null || (typeof v === "number" && Number.isFinite(v) && v >= 0))) err(at, `${field} must be a number, or null when it is not known`);
    }
    if (typeof e.kd === "number" && e.kd > 100) err(at, "kd is a difficulty from 0 to 100");
    if (typeof e.brief !== "string" || !e.brief.trim()) err(at, "brief is missing");
    if (!PLAN_STATUSES.includes(e.status as string)) err(at, `status must be one of: ${PLAN_STATUSES.join(", ")}`);
    if (e.format !== undefined && !(FORMATS as readonly unknown[]).includes(e.format)) err(at, `format must be one of: ${FORMATS.join(", ")}`);
    if (e.status === "published") {
      if (typeof e.publishedOn !== "string" || !isIsoDate(e.publishedOn)) err(at, "a published topic needs publishedOn as YYYY-MM-DD");
    } else if (e.publishedOn !== undefined) err(at, `publishedOn is set but the status is ${e.status}`);
    if (e.status === "dropped") {
      if (typeof e.droppedWhy !== "string" || !e.droppedWhy.trim()) err(at, "a dropped topic needs droppedWhy");
    } else if (e.droppedWhy !== undefined) warn(at, `droppedWhy is set but the status is ${e.status}`);

    if (errors.length === before) items.push(e as unknown as PlanItem);
  });
  return items;
}

// ── Pictures ──────────────────────────────────────────────────────────────

/** Width and height of a WebP file, or null when the file is not a WebP. */
function webpSize(file: string): { width: number; height: number } | null {
  const b = readFileSync(file);
  if (b.length < 30 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return null;
}

/** What a Bloomia picture never shows. The picture script rules these out itself, so a prompt only says what is in the picture. */
const PICTURE_NEVER = /\b(pills?|capsules?|supplements?|medications?|medicines?|prescriptions?|syringes?|hospitals?|clinics?|exam(ination)? rooms?|waiting rooms?|stethoscopes?|lab coats?|white coats?|bathroom scales?|weighing scales?|measuring tapes?|tape measures?|belly|bellies|waistlines?|before[- ]and[- ]after|naked|nude|lingerie|underwear|bikinis?|swimsuits?|photo-?realistic)\b/i;

// ── Bloomia's rules ───────────────────────────────────────────────────────

/** Words and phrases no post may contain. Each line says what to do instead. */
const BANNED: [RegExp, string][] = [
  [/\bcur(e|es|ed|ing)\b/i, "Bloomia never speaks of a cure: say what is known to help, for whom, and according to which source"],
  [/\brevers(e|es|ed|ing)\b[^.?!\n]{0,40}\b(menopause|perimenopause|aging|ageing|hormon\w*|symptoms?|weight|fat|bone loss|hair loss|the clock|damage)\b/i, "nothing is promised to be reversed: describe what changes and what can ease it"],
  [/\b(fix\w*|balanc\w*|rebalanc\w*|reset\w*|restor\w*|optimi[sz]\w*|boost\w*|harmoni[sz]\w*)\s+(your |her |my |the |those |these )?hormon\w+/i, 'no post claims to fix, balance, reset or boost hormones: say what the body is doing and what guidelines suggest'],
  [/\bhormon\w*[- ](balanc\w+|reset|rebalanc\w+|harmon\w+)\b/i, 'no "hormone balancing" or "hormone reset": the phrase promises something no source supports'],
  [/\bdetox\w*\b/i, "no detox claims: remove the word"],
  [/\bmiracle\w*\b/i, "no miracle: remove the word"],
  [/\bguarantee[ds]?\b/i, "no result is guaranteed: remove the word"],
  [/\bdoctors? (hate|don(’|')?t want you to know|won(’|')?t tell you)\b/i, "no clickbait against doctors: say what the reader can ask her doctor"],
  [/\b(one|this) (weird|simple|little) trick\b/i, "no clickbait: say plainly what the section covers"],
  [/\b(melt\w*|blast\w*|torch\w*|incinerat\w*)\s+(away\s+)?(your\s+|the\s+|stubborn\s+|belly\s+|body\s+|menopause\s+)*fat\b/i, "no fat-melting language: describe what is known about body changes at this stage"],
  [/\banti-?age?ing\b/i, 'no "anti-aging": Bloomia does not treat age as a fault'],
  [/\b(clinically|scientifically|medically) proven\b/i, 'nothing is "proven" in a post: name the study, its size and its kind, and link it'],
  [/\b(we|I) recommend\b|\bour (top )?picks?\b|\btop picks?\b|\bwhere to buy\b|\bbuy (it|them|one|this|these) (here|now|on|at|from)\b|\bshop now\b|\b(discount|coupon|promo) codes?\b|\buse code\b/i, "a post recommends nothing to buy: remove it (the page adds the one closing block for Bloomia's free check)"],
];

/** Telling her what she has, or what it is not. */
const DIAGNOSIS: [RegExp, string][] = [
  [/\b(it|this|that)(’s|'s| is| was)? (definitely |certainly |probably |simply |just )?not (just |only )?(anxiety|depression|dementia|alzheimer(’|')?s|your heart|a heart (attack|problem|condition)|a panic attack|a panic disorder)\b/i, "a post never rules a condition out for her: say what is known about this symptom at this stage, and when to see a doctor"],
  [/\byou (do not|don(’|')?t) have (anxiety|depression|dementia|alzheimer(’|')?s|a heart (problem|condition)|heart disease|adhd|a thyroid (problem|condition))\b/i, "a post never rules a condition out for her: say what is known, and when to see a doctor"],
  [/\b(stop|start|quit|skip|double|halve|increase|reduce|lower|raise|change|adjust) (taking )?your (medications?|medicines?|meds|dose|dosage|prescriptions?|antidepressants?|hrt|hormones?|hormone therapy|birth control|blood pressure (pills?|medication))\b/i, "a post never tells her what to do with a medicine: say it is a decision to make with the clinician who prescribed it"],
  [/\byou (should|must|need to|have to|ought to) (start|try|take|get on|go on|ask for|demand|avoid|stop|refuse|stay (away|off) from|come off) (hrt|mht|hormone (replacement )?therapy|estrogen|estradiol|progesterone|testosterone)\b/i, "hormone therapy is described fairly, never recommended or discouraged for the reader: give what the guidelines say and the questions to ask"],
];

/** Claims to a person, a credential or customers that Bloomia does not have. */
const CREDENTIALS: [RegExp, string][] = [
  [/\b(medically|clinically|expert|doctor|physician)[- ]reviewed\b/i, "no post is reviewed by a clinician, and the page says so: remove the claim"],
  [/(?<!not (written or )?)\breviewed by (a|an|our|the|dr\.?)\b/i, "no post is reviewed by anyone but Bloomia: remove the claim"],
  [/\bour (doctors?|physicians?|clinicians?|gynecologists?|medical (team|board|advisors?|experts?)|experts?|nutritionists?|dietitians?|coaches|nurses?)\b/i, "Bloomia has no clinician or expert on staff: the byline is Bloomia, and the facts come from the listed sources"],
  [/\bas (a|an) (doctor|physician|nurse|gynecologist|ob-?gyn|dietitian|nutritionist|clinician|therapist|menopause (specialist|practitioner|coach))\b/i, "claims a credential we do not have: the byline is Bloomia"],
  [/\bin my (practice|clinic|\d+ years)\b|\bmy patients?\b|\bI(’|')?ve treated\b/i, "claims a practice we do not have: the byline is Bloomia"],
];

/** A supplement or drug brand as it is sold. The generic name is always allowed. */
const BRANDS = [
  // supplements
  "Estroven", "Amberen", "Remifemin", "Equelle", "Bonafide", "Relizen", "Thermella", "Ristela", "Revaree", "O Positiv", "MENO Gummies",
  "Kindra", "Womaness", "Hey Estrogen", "Nutrafol", "Olly", "Nature Made", "Nature's Bounty", "Garden of Life", "Thorne",
  "Pure Encapsulations", "NOW Foods", "Centrum", "Natrol", "Calm Magnesium", "Athletic Greens", "AG1", "Provitalize", "Happy Mammoth",
  "Menofit", "MenoLabs", "Pause Well-Aging", "Stripes Beauty",
  // medicines
  "Veozah", "Lynkuet", "Premarin", "Prempro", "Estrace", "Vivelle", "Vivelle-Dot", "Climara", "Divigel", "EstroGel", "Evamist", "Elestrin",
  "Prometrium", "Provera", "Bijuva", "Activella", "Angeliq", "CombiPatch", "Climara Pro", "Duavee", "Brisdelle", "Osphena", "Intrarosa",
  "Vagifem", "Imvexxy", "Estring", "Femring", "Yuvafem", "Mirena", "Ozempic", "Wegovy", "Zepbound", "Mounjaro", "Saxenda", "Ambien",
  "Lunesta", "Belsomra", "Lexapro", "Effexor", "Paxil", "Zoloft", "Prozac", "Pristiq", "Cymbalta", "Xanax", "Neurontin", "Lyrica",
  "Oxytrol", "Fosamax", "Prolia", "Evista", "Addyi", "Vyleesi", "Advil", "Tylenol", "Benadryl", "ZzzQuil", "Unisom",
];
const BRAND_PATTERN = new RegExp(`(?<![A-Za-z])(${BRANDS.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ -]")).join("|")})(?![A-Za-z])`);

/** "300 mg", "2,000 IU", "400 micrograms": an amount to take. "mg/dL" is a lab value and is left alone. */
const DOSE = /\b\d[\d,.]*\s?(?:mg|mcg|µg|μg|iu|milligrams?|micrograms?|international units)\b(?!\s?\/)/gi;
/** Words that show a sentence is describing a study or a trial, where the amount tested may be reported. */
const STUDY_WORDS = /\b(trial|trials|study|studies|studied|randomi[sz]ed|placebo|participants|researchers|tested|cohort|meta-analysis|systematic review|investigators)\b/i;
/** A figure: a percentage, "1 in 4", "two out of three". */
const FIGURE = /\b\d[\d,.]*\s?(?:%|percent\b)|\b\d+ (?:in|out of) \d+\b|\b(?:one|two|three|four|five|six|seven|eight|nine) (?:in|out of) (?:two|three|four|five|six|seven|eight|nine|ten|\d+)\b/gi;

const AI_MENTIONS: RegExp[] = [
  /\bA\.?I\b\.?/,
  /\bartificial intelligence\b/i,
  /\bchat ?gpt\b/i,
  /\bopenai\b/i,
  /\banthropic\b/i,
  /\b(large )?language models?\b/i,
  /\bLLMs?\b/,
  /\bmachine[- ](generated|written|learning)\b/i,
  /\bchatbots?\b/i,
];

/** Wording the style guide rules out. These produce advice, because a machine cannot read the context. */
const TONE: [RegExp, string][] = [
  [/\b(in|within|after) (just |only |as little as |as few as )?(\d+|one|two|three|four|six|eight|ten|twelve|a few) (days?|nights?|weeks?|months?)\b/i, "may read as a timeline for a result; keep it only if it reports how long a named study ran, never as what she can expect"],
  [/\byou(’ll|'ll| will) (feel|sleep|lose|see|notice|be (back|yourself)|get your)\b/i, "promises a result; say what a source found, for whom, and that her experience may differ"],
  [/\b(studies show|research shows|science says|experts say|doctors say|scientists (say|have found)|according to (a|one) study|it(’|')?s been shown)\b/i, "points to evidence without naming it; name the body or the study, give its size and kind, and link it"],
  [/\b(that|this|it)(’s|'s| is) (just |simply |definitely |probably |likely )?(perimenopause|menopause|your hormones|hormonal)\b/i, "may read as telling her what she has; say it can be a sign of perimenopause, and that only a clinician who knows her history can say"],
  [/\b(?<!(if|when|whether|once|while|unless|until|that|know|sure|think|mean|means|say|says) )you (have|are in|’re in|'re in) (perimenopause|menopause|early menopause|a hormone imbalance|low estrogen|estrogen dominance|adrenal fatigue)\b/i, "may read as a diagnosis; a post says what is known, never what she has"],
  [/\b(hrt|mht|hormone (replacement )?therapy) is (completely |perfectly |totally )?(safe|dangerous|risky|the best|the answer|the solution|right for you|not worth|a must|essential)\b/i, "judges hormone therapy for the reader; give what the guidelines say, for whom, and the questions to ask"],
  [/\b(hormone imbalance|estrogen dominance|adrenal fatigue|leaky gut)\b/i, "is a term medical bodies do not use as a diagnosis; use the wording of the source"],
  [/\b(\d[\d,]*\+? (women|customers|members|readers|users) (have |already )?(used|trust|joined|bought|taken|tried))|our (customers|members|users|readers|community) (say|report|tell|love|swear)\b|\btestimonials?\b/i, "reads like a testimonial or a customer count; a post has none"],
  [/\b(Protocol|\$\s?27)\b/, "mentions the product or its price in the text; a post does not pitch, the page adds the one closing block"],
  [/\b(oestrogen|oestradiol|gynaecolog\w+|anaemi\w+|ageing|paediatric\w*|colour\w*|behaviour\w*|programme|fibre|tumour\w*|haemo\w+|diarrhoea)\b/i, "is British spelling; a post is written in American English"],
  [/\b(suffer(s|ing|ed)? from|sufferers?|battle with|victims? of)\b/i, "casts her as a sufferer; say she is living with it, or simply that she has it"],
];
/** Subjects where a missing emergency line would matter. */
const HEART = /\b(chest pain|heart attack|palpitations?|racing heart|heart (is |was |starts? )?(racing|pounding)|short(ness)? of breath)\b/i;
const EMERGENCY = /\b(911|emergency (room|department|care|services)|call for emergency|urgent care|right away|immediately)\b/i;
const SELF_HARM = /\b(suicid\w+|self-harm|harming yourself|hurting yourself|not wanting to (be here|live)|end(ing)? (your|their|her) life)\b/i;

function lineOf(text: string, index: number) {
  return text.slice(0, index).split("\n").length;
}
/** Sentences, roughly: enough to tell whether an amount sits inside the description of a study. */
const sentences = (text: string) => text.split(/(?<=[.!?])\s+|\n+/).filter((s) => s.trim());
const figuresIn = (text: string) => [...text.matchAll(FIGURE)].map((m) => m[0].toLowerCase().replace(/\s+/g, " ").replace(/ ?percent/, "%").replace(/ %/, "%"));

// ── Main ──────────────────────────────────────────────────────────────────

function main() {
  const only = process.argv.slice(2).find((a) => !a.startsWith("--"));
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

  const plan = readPlan();
  const planBySlug = new Map(plan.map((p) => [p.slug, p]));
  const categorySlugs = new Set(CATEGORIES.map((c) => c.slug));
  const sitePages = new Set(Object.entries(SITE_PAGES).filter(([, file]) => existsSync(path.join(ROOT, file))).map(([route]) => route));

  const files = existsSync(POSTS_DIR) ? readdirSync(POSTS_DIR).filter((f) => f.endsWith(".md")).sort() : [];
  const posts = files.flatMap((f) => {
    const slug = f.replace(/\.md$/, "");
    const raw = readFileSync(path.join(POSTS_DIR, f), "utf8");
    try {
      const { data, content } = matter(raw);
      return [{ slug, raw, data: data as Record<string, any>, content, date: typedDate(raw, "date", data.date) }]; // eslint-disable-line @typescript-eslint/no-explicit-any
    } catch (e) {
      err(slug, `the front matter is not valid YAML: ${(e as Error).message.split("\n")[0]}`);
      return [];
    }
  });
  const bySlug = new Map(posts.map((p) => [p.slug, p]));

  if (only && !bySlug.has(only)) err(only, `content/blog/posts/${only}.md does not exist or could not be read`);

  for (const p of posts) {
    if (only && p.slug !== only) continue;
    const w = p.slug;
    const d = p.data;
    const planned = planBySlug.get(p.slug);

    // File name and plan
    if (!SLUG.test(p.slug)) err(w, "the file name must be lowercase words joined by hyphens (it is the address of the post)");
    if (RESERVED_SLUGS.includes(p.slug)) err(w, `"${p.slug}" is a reserved address; choose another file name`);
    if (!planned) err(w, "is not in content/blog/editorial-plan.json: the file name must be the slug of a planned topic");

    // Front matter
    for (const key of Object.keys(d)) if (!POST_KEYS.includes(key)) warn(w, `unknown front matter field "${key}" (fields: ${POST_KEYS.join(", ")})`);
    if (!d.title) err(w, "title is missing");
    else if (String(d.title).length > 70) err(w, `title is ${String(d.title).length} characters (max 70)`);
    const seoTitle = String(d.seoTitle ?? d.title ?? "");
    if (seoTitle.length > 60) warn(w, `the browser title (${d.seoTitle ? "seoTitle" : "title"}) is ${seoTitle.length} characters; search results cut around 60, add a shorter seoTitle`);
    const desc = String(d.description ?? "");
    if (desc.length < 110 || desc.length > 165) err(w, `description is ${desc.length} characters (want 110 to 165)`);
    if (!isIsoDate(p.date)) err(w, `date "${p.date}" is not a real date written YYYY-MM-DD`);
    else if (p.date > tomorrow) err(w, `date ${p.date} is in the future; a post is live as soon as it is pushed, so date it the day it goes out (today is ${today} UTC)`);
    if (d.updated !== undefined) {
      const updated = typedDate(p.raw, "updated", d.updated);
      if (!isIsoDate(updated)) err(w, `updated "${updated}" is not a real date written YYYY-MM-DD`);
      else if (updated < p.date) err(w, "updated is earlier than date");
      else if (updated > tomorrow) err(w, "updated is in the future");
    }
    if (!categorySlugs.has(d.category)) err(w, `category "${d.category}" is not one of: ${[...categorySlugs].join(", ")}`);
    if (d.format !== undefined && !(FORMATS as readonly unknown[]).includes(d.format)) err(w, `format must be one of: ${FORMATS.join(", ")}`);
    const format = formatOf(d.format);
    const template = TEMPLATES[format];
    if (!d.keyword) err(w, "keyword is missing");
    if (!Array.isArray(d.summary) || d.summary.length < 2 || d.summary.length > 5 || d.summary.some((s: unknown) => typeof s !== "string" || !s.trim())) err(w, "summary needs 2 to 5 bullets of text");
    if (!Array.isArray(d.faq) || d.faq.length < 3 || d.faq.length > 6) err(w, "faq needs 3 to 6 questions");
    else {
      for (const f of d.faq) {
        if (!f?.q || !f?.a) err(w, "every faq item needs q and a");
        else {
          if (!String(f.q).trim().endsWith("?")) warn(w, `faq question "${String(f.q).slice(0, 50)}" does not end with a question mark`);
          const n = wordsIn(String(f.a));
          if (n < 30 || n > 110) warn(w, `faq answer to "${String(f.q).slice(0, 50)}" is ${n} words; aim for 40 to 90`);
        }
      }
    }

    // Against the plan
    if (planned) {
      if (planned.status !== "published") err(w, `the plan lists this topic as ${planned.status}; set status to "published" and publishedOn to ${isIsoDate(p.date) ? p.date : "the post's date"}`);
      else if (planned.publishedOn !== p.date) warn(w, `the plan says publishedOn ${planned.publishedOn} but the post is dated ${p.date}`);
      if (categorySlugs.has(d.category) && planned.category !== d.category) err(w, `category is "${d.category}" but the plan says "${planned.category}"`);
      if (formatOf(planned.format) !== format) err(w, `format is "${format}" but the plan says "${formatOf(planned.format)}"`);
      if (d.keyword && String(d.keyword).trim().toLowerCase() !== planned.primary.trim().toLowerCase()) warn(w, `keyword "${d.keyword}" is not the plan's primary keyword "${planned.primary}"`);
    }

    // Keyword placement
    if (d.keyword) {
      const stop = new Set(["a", "an", "the", "to", "my", "your", "from", "on", "in", "of", "for", "do", "does", "how", "is", "it", "at", "when", "what", "why", "can", "should", "i", "you", "and", "with", "this", "am"]);
      const words = String(d.keyword).toLowerCase().split(/\s+/).filter((x) => x && !stop.has(x));
      const head = `${d.title} ${d.seoTitle ?? ""}`.toLowerCase();
      const missing = words.filter((x) => !head.includes(x.replace(/s$/, "")));
      if (missing.length) warn(w, `the title is missing keyword word(s): ${missing.join(", ")}`);
      const firstPara = p.content.trim().split(/\n\s*\n/)[0]?.toLowerCase() ?? "";
      if (!words.every((x) => firstPara.includes(x.replace(/s$/, "")))) warn(w, "the first paragraph does not contain the keyword");
    }

    // Pictures
    const listed: { src?: string; alt?: string; prompt?: string; style?: string }[] = [...(d.hero ? [d.hero] : []), ...(Array.isArray(d.images) ? d.images : [])];
    if (!d.hero?.src) err(w, "hero image is missing: add hero with src /blog/" + p.slug + "/hero.webp, alt and prompt");
    for (const img of listed) {
      const src = String(img?.src ?? "");
      if (!src.startsWith(`/blog/${p.slug}/`) || !src.endsWith(".webp")) err(w, `image src "${src}" must be /blog/${p.slug}/<name>.webp`);
      else {
        const file = path.join(ROOT, "public", src);
        if (!existsSync(file)) err(w, `image file missing: public${src} (run scripts/blog/generate-images.ts ${p.slug})`);
        else {
          const size = webpSize(file);
          if (!size) err(w, `public${src} is not a WebP file`);
          else if (size.width !== IMAGE_WIDTH || size.height !== IMAGE_HEIGHT) warn(w, `public${src} is ${size.width}x${size.height}; pictures are ${IMAGE_WIDTH}x${IMAGE_HEIGHT}`);
        }
      }
      if (!img?.alt || img.alt.length < 15) err(w, `image ${src} needs an alt that says what it shows`);
      if (!img?.prompt) warn(w, `image ${src} has no prompt (it cannot be generated again)`);
      else {
        const never = String(img.prompt).match(PICTURE_NEVER);
        if (never) err(w, `the prompt of ${src} mentions "${never[0]}", which a Bloomia picture never shows: describe only what is in the picture (the script rules the rest out itself)`);
      }
      if (img?.style !== undefined && !(IMAGE_STYLES as readonly unknown[]).includes(img.style)) err(w, `image ${src}: style must be one of ${IMAGE_STYLES.join(", ")}`);
    }
    const bodyImages = [...p.content.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1]);
    for (const src of bodyImages) {
      if (!src.startsWith("/")) err(w, `body image ${src} must be a file of the site (/blog/${p.slug}/<name>.webp)`);
      else if (!existsSync(path.join(ROOT, "public", src))) err(w, `body image missing on disk: ${src}`);
      else if (!listed.some((img) => img?.src === src)) warn(w, `${src} is in the body but not listed under images in the front matter`);
    }
    for (const img of Array.isArray(d.images) ? d.images : []) {
      if (img?.src && !bodyImages.includes(img.src)) warn(w, `${img.src} is listed in images but not placed in the body`);
    }

    // Body structure, by template
    const text = p.content.replace(/```[\s\S]*?```/g, "");
    const prose = text
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\]\([^)]*\)/g, "]")
      .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, " ");
    const wordCount = wordsIn(prose);
    if (wordCount < template.minWords) err(w, `only ${wordCount} words; the ${format} template needs at least ${template.minWords}`);
    else if (wordCount < template.aimWords[0] || wordCount > template.aimWords[1]) warn(w, `${wordCount} words; the ${format} template usually runs ${template.aimWords[0]} to ${template.aimWords[1]}`);
    if (/^# /m.test(text)) err(w, 'the body must not have a "# " heading (the title is the only H1)');
    const h2s = [...text.matchAll(/^## +(.+)$/gm)].map((m) => m[1].trim());
    if (h2s.length < template.minSections) err(w, `only ${h2s.length} "## " sections; the ${format} template needs at least ${template.minSections}`);
    else if (h2s.length < template.aimSections[0] || h2s.length > template.aimSections[1]) warn(w, `${h2s.length} "## " sections; the ${format} template usually has ${template.aimSections[0]} to ${template.aimSections[1]}`);
    const hasTable = /^\s*\|.+\|\s*\n\s*\|[\s:|-]+\|\s*$/m.test(text);
    const hasNumberedList = /^\s{0,3}1[.)] .+\n(?:.*\n)*?\s{0,3}2[.)] /m.test(text);
    if (template.needs === "table" && !hasTable) err(w, `the ${format} template needs a table that puts the options side by side`);
    if (template.needs === "steps" && !hasNumberedList) err(w, `the ${format} template needs numbered steps (1. 2. 3.) the reader can follow`);
    if (template.needs === "either" && !hasTable && !hasNumberedList) err(w, "the post needs at least one table or one numbered list the reader can follow");
    if (/<\s*(script|iframe|style|object|embed|form|input|button)\b/i.test(p.content)) err(w, "the body contains raw HTML that is not allowed (script, iframe, style, object, embed, form)");

    // What a visitor reads: the body without its addresses, and the front matter texts shown on the page.
    const bodyShown = prose;
    const metaShown = [
      String(d.title ?? ""),
      String(d.seoTitle ?? ""),
      desc,
      ...(Array.isArray(d.summary) ? d.summary.map(String) : []),
      ...(Array.isArray(d.faq) ? d.faq.flatMap((f: Record<string, unknown>) => [String(f?.q ?? ""), String(f?.a ?? "")]) : []),
      ...listed.map((img) => String(img?.alt ?? "")),
    ].join("\n");
    const shown = `${metaShown}\n${bodyShown}`;

    // The doctor line
    const doctorHeading = h2s.findIndex((h) => /\bwhen to (see|call|talk to|contact|check in with) (a|your|the) (doctor|clinician|gynecologist|provider|healthcare provider)\b/i.test(h));
    if (template.doctorSection) {
      if (doctorHeading < 0) err(w, `no "## When to see a doctor" section; a ${format} post needs one near the end, with the signs that mean she should be seen and how soon`);
      else if (doctorHeading < h2s.length - 3) warn(w, 'the "When to see a doctor" section comes early; it belongs near the end, among the last three sections');
    }
    if (!template.doctorSection && doctorHeading < 0 && !/\b(see|ask|tell|talk (to|with)|call|check with|speak (to|with)|bring (it|this|them) (up )?(to|with)) (a|your|the) (doctor|clinician|gynecologist|ob-?gyn|primary care (doctor|provider|clinician)|nurse practitioner|pharmacist|(health ?care|medical) (provider|professional))\b/i.test(bodyShown)) {
      err(w, "the post never tells her when to see a doctor: add the sentence (or the section) that says when this needs a clinician");
    }
    if (/\bnot medical advice\b/i.test(bodyShown)) warn(w, 'the body says "not medical advice"; the page already prints that line and who wrote the post, so say it once, there');
    if (HEART.test(shown) && !EMERGENCY.test(bodyShown)) warn(w, "the post mentions chest symptoms or a racing heart but never says when that is an emergency; say it plainly (in the US: call 911)");
    if (SELF_HARM.test(shown) && !/\b988\b/.test(bodyShown)) err(w, "the post touches on self-harm or suicide without the crisis line; add that in the US she can call or text 988 at any hour");

    // Banned words, diagnosis, credentials, brands, AI
    for (const [pattern, why] of [...BANNED, ...DIAGNOSIS, ...CREDENTIALS]) {
      const hit = shown.match(pattern);
      if (hit) err(w, `"${hit[0].trim()}": ${why}`);
    }
    const brand = shown.match(BRAND_PATTERN);
    if (brand) err(w, `names the brand "${brand[0]}"; use the generic name or drop it: a post never names a supplement or a medicine by its brand`);
    for (const pattern of AI_MENTIONS) {
      const hit = shown.match(pattern);
      if (hit) {
        err(w, `mentions "${hit[0]}"; a post never mentions AI`);
        break;
      }
    }
    for (const [pattern, why] of TONE) {
      const hit = shown.match(pattern);
      if (hit) warn(w, `"${hit[0].trim()}" ${why}`);
    }
    if ((bodyShown.match(/\byou(r|rs|rself|’re|'re|’ll|'ll|’ve|'ve)?\b/gi) ?? []).length < 10) warn(w, 'the body rarely says "you"; a post is written to one woman, in the second person');

    // Doses: an amount to take appears only inside the description of a study
    for (const s of sentences(shown)) {
      const doses = s.match(DOSE);
      if (doses && !STUDY_WORDS.test(s)) {
        err(w, `gives an amount ("${doses[0]}") outside the description of a study: remove it; a post never says how much of anything to take`);
        break;
      }
    }

    // Sources: the pages the post relies on, listed under the article
    const sources = (Array.isArray(d.sources) ? d.sources : []) as { title?: string; url?: string; publisher?: string }[];
    if (sources.length < 3) err(w, `${sources.length} source(s) in the front matter; list at least 3 pages you opened (see STYLE-GUIDE.md, "Sources")`);
    if (sources.length > 8) warn(w, `${sources.length} sources; keep the 3 to 6 that support the post best`);
    const sourceUrls = new Set<string>();
    let accepted = 0;
    let studies = 0;
    for (const src of sources) {
      let host = "";
      let pathname = "";
      try {
        const u = new URL(String(src?.url));
        if (u.protocol !== "https:") throw new Error();
        host = u.hostname.replace(/^www\./, "");
        pathname = u.pathname;
      } catch {
        err(w, `source "${src?.title ?? "?"}" needs an https url (a page that only loads over http is not a source)`);
        continue;
      }
      if (OWN_SITE.test(host)) err(w, `source ${src.url} is our own site; sources are other publishers`);
      else if (onList(host, REFUSED_SOURCES)) err(w, `source ${host} is a seller, a brand, a forum or another content site; replace it with the guideline, the public health page or the PubMed record that states the fact`);
      else if (isAccepted(host)) {
        accepted++;
        if (isStudyHost(host)) studies++;
      } else warn(w, `source ${host} is not on the lists in check.ts (guidelines, public health bodies, major clinics, PubMed and journals); replace it with one of those, or say in your report why it belongs there`);
      if (AFFILIATE.test(String(src.url))) err(w, `source ${src.url} carries a tracking or affiliate mark; link the plain address of the page`);
      if (pathname === "/" || pathname === "") warn(w, `source ${src.url} is a home page; link the page that states the fact`);
      if (!src.title || src.title.length < 5) err(w, `source ${src.url} needs the page's own title`);
      if (!src.publisher) err(w, `source ${src.url} needs a publisher`);
      if (sourceUrls.has(String(src.url))) err(w, `source ${src.url} is listed twice`);
      sourceUrls.add(String(src.url));
    }
    if (sources.length >= 3 && accepted < 3) err(w, `only ${accepted} of the sources are a guideline, a public health body, a major clinic or a study; a post needs at least 3 of those`);
    if (studies > 0 && !(/\b\d[\d,]*\s+(women|participants|people|patients|adults|respondents)\b/i.test(bodyShown) && /\b(randomi[sz]ed|trial|cohort|meta-analysis|review|survey|cross-sectional|observational|longitudinal)\b/i.test(bodyShown))) {
      warn(w, "a study is among the sources but the text never gives its size and kind; say them where you cite it (\"a trial of 106 women\", \"a survey of about 1,300 women\")");
    }

    // Links
    const links = [...p.content.matchAll(/(?<!!)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => ({ text: m[1], href: m[2] }));
    const internal = new Map<string, number>();
    const cited = new Set<string>();
    for (const { text: anchor, href: raw } of links) {
      const href = raw.split("#")[0].replace(/(.)\/$/, "$1");
      if (/^(click )?here$|^this (link|page)$|^read more$|^learn more$/i.test(anchor.trim()) || /^https?:\/\//.test(anchor.trim())) warn(w, `link text "${anchor}" should say what the reader gets`);
      if (/^https?:\/\//.test(raw)) {
        let host = "";
        try {
          host = new URL(raw).hostname;
        } catch {
          err(w, `link ${raw} is not a valid address`);
          continue;
        }
        if (OWN_SITE.test(host)) err(w, `use a link starting with / instead of ${raw}`);
        else {
          if (!raw.startsWith("https://")) err(w, `link ${raw} must be https`);
          if (AFFILIATE.test(raw)) err(w, `link ${raw} carries a tracking or affiliate mark; link the plain address of the page`);
          const known = sourceUrls.has(raw) ? raw : sourceUrls.has(raw.split("#")[0]) ? raw.split("#")[0] : null;
          if (known) cited.add(known);
          else err(w, `${raw} is linked in the body but is not one of the post's sources: a post links out only to its sources, so list it there or remove the link`);
        }
        continue;
      }
      if (raw.startsWith("#")) continue;
      if (/^(mailto|tel):/i.test(raw)) {
        err(w, `link "${raw}" is not allowed in a post`);
        continue;
      }
      if (!raw.startsWith("/")) {
        err(w, `link "${raw}" must start with / or https://`);
        continue;
      }
      internal.set(href, (internal.get(href) ?? 0) + 1);
      if (sitePages.has(href)) continue;
      const post = href.match(/^\/blog\/([a-z0-9-]+)$/);
      if (post) {
        if (post[1] === p.slug) err(w, "links to itself");
        else if (!bySlug.has(post[1])) err(w, `links to ${href}, which is not a post`);
        continue;
      }
      const topic = href.match(/^\/blog\/category\/([a-z0-9-]+)$/);
      if (topic) {
        if (!categorySlugs.has(topic[1])) err(w, `links to the unknown topic ${href}`);
        continue;
      }
      err(w, `links to ${href}, which is not a page a post may link to (allowed: ${[...sitePages].join(", ")}, /blog/<post>, /blog/category/<topic>)`);
    }
    const assessmentLinks = internal.get(ASSESSMENT_PATH) ?? 0;
    if (assessmentLinks === 0) err(w, `no link to the free check (${ASSESSMENT_PATH}) in the body; mention it once, inside a sentence where it helps her`);
    if (assessmentLinks > 1) err(w, `the free check (${ASSESSMENT_PATH}) is linked ${assessmentLinks} times in the body; once is the rule (the page adds the closing block)`);
    for (const [href, n] of internal) if (n > 1 && href !== ASSESSMENT_PATH) warn(w, `${href} is linked ${n} times; link a page once`);
    const toPosts = [...internal.keys()].filter((h) => /^\/blog\/(?!category\/)[a-z0-9-]+$/.test(h)).length;
    const others = bySlug.size - 1;
    if (toPosts < Math.min(2, others)) warn(w, `links to ${toPosts} other post(s); link at least ${Math.min(2, others)} that help with her next question`);
    if (![...internal.keys()].some((h) => h.startsWith("/blog/category/"))) warn(w, "no link to a topic page (/blog/category/<topic>)");
    if (internal.size > 15) warn(w, `links to ${internal.size} different pages of the site; above 15 the links stop helping the reader`);
    if (cited.size < 2) err(w, `${cited.size} of the sources ${cited.size === 1 ? "is" : "are"} linked in the body; cite at least 2 where their facts appear ("the [National Institute on Aging explains](https://…)")`);

    // Figures: a percentage or "1 in 4" sits next to its source
    const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const hasSourceLink = (block: string) =>
      [...block.matchAll(/\]\((https:\/\/[^)\s]+)/g)].some((m) => sourceUrls.has(m[1]) || sourceUrls.has(m[1].split("#")[0]));
    blocks.forEach((block, i) => {
      if (/^#{1,6} /.test(block) || /^!\[/.test(block)) return;
      const figures = block.replace(/\]\([^)]*\)/g, "]").match(FIGURE);
      if (!figures) return;
      if (hasSourceLink(block) || (i > 0 && hasSourceLink(blocks[i - 1]))) return;
      err(w, `line ${lineOf(p.raw, p.raw.indexOf(block.slice(0, 40)))} gives a figure ("${figures[0]}") with none of the post's sources linked in that paragraph or the one before: link the source that states it, or remove the figure`);
    });
    const bodyFigures = new Set(figuresIn(bodyShown));
    for (const figure of new Set(figuresIn(metaShown))) {
      if (!bodyFigures.has(figure)) warn(w, `the figure "${figure}" is in the description, the summary or the FAQ but not in the body, where its source is linked; the same figures must appear in both`);
    }
  }

  // Plan against the posts
  for (const item of plan) {
    if (item.status === "published" && !bySlug.has(item.slug)) err("editorial-plan.json", `${item.slug} is marked published but content/blog/posts/${item.slug}.md does not exist`);
  }
  if (only) {
    // The loop above looked at one post; the plan still has to agree with every file.
    for (const p of posts) {
      if (p.slug === only) continue;
      const planned = planBySlug.get(p.slug);
      if (!planned) err(p.slug, "is not in content/blog/editorial-plan.json");
      else if (planned.status !== "published") err(p.slug, `has a post file but the plan lists it as ${planned.status}`);
    }
  }

  for (const line of warnings) console.log(line);
  for (const line of errors) console.log(line);
  const n = only ? 1 : posts.length;
  if (errors.length) {
    console.log(`\n${errors.length} problem(s) to fix, ${warnings.length} piece(s) of advice, in ${n} post(s) and ${plan.length} planned topic(s).`);
    process.exit(1);
  }
  console.log(`${warnings.length ? "\n" : ""}${n} post(s) and ${plan.length} planned topic(s) checked, ${warnings.length} piece(s) of advice.`);
  console.log("OK");
}

try {
  main();
} catch (e) {
  console.error(e instanceof Error ? e.stack : e);
  process.exit(1);
}
