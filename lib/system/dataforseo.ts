// From quizOS's site kit (kit/site/lib/system/dataforseo.ts). Change it there, then `npm run kit -- sync`: this copy is replaced.
// DataForSEO: the one client every agent's data goes through (backlinks for the Link
// Builder; keyword and search-result data where the site gives its SEO agent research).
//
// This file only talks to the API and formats what comes back. It imports nothing
// from the server, so the one-off research script (scripts/system/seo-research.ts)
// can use it too. The spending ceilings are held one level up (backlinks.ts, and seo.ts where there is one):
// nothing here should be called by an agent directly.
//
// The account is pay-as-you-go. A DataForSEO Labs request costs about $0.01 plus
// $0.0001 per row returned; a search-results page costs a fraction of a cent. The
// real cost comes back with every answer and is what the ledger records.

/** A mistake in what was asked, or a request DataForSEO refused: shown as is */
export class SeoDataError extends Error {}

const API = "https://api.dataforseo.com/v3/";

/** United States, English: the market every project writes for first */
export const DEFAULT_LOCATION = 2840;
export const DEFAULT_LANGUAGE = "en";

export const SEO_VIEWS = ["ideas", "suggestions", "related", "overview", "serp", "ranked", "competitors"] as const;
export type SeoView = (typeof SEO_VIEWS)[number];

interface ApiTask {
  status_code: number;
  status_message: string;
  cost?: number;
  result?: Record<string, unknown>[] | null;
}

export interface SeoCredentials {
  login: string;
  password: string;
}

export async function dataforseo(
  credentials: SeoCredentials,
  endpoint: string,
  body: Record<string, unknown>,
): Promise<{ result: Record<string, unknown>; cost: number }> {
  let response: Response;
  try {
    response = await fetch(`${API}${endpoint}`, {
      method: "POST",
      headers: {
        authorization: `Basic ${Buffer.from(`${credentials.login}:${credentials.password}`).toString("base64")}`,
        "content-type": "application/json",
      },
      body: JSON.stringify([body]),
      signal: AbortSignal.timeout(50_000),
    });
  } catch (err) {
    throw new Error(`DataForSEO did not answer: ${err instanceof Error ? err.message : err}`);
  }
  const data = (await response.json().catch(() => null)) as { status_message?: string; cost?: number; tasks?: ApiTask[] } | null;
  const task = data?.tasks?.[0];
  if (!response.ok || !task) throw new Error(`DataForSEO answered ${response.status}: ${data?.status_message ?? "no task returned"}`);
  const cost = task.cost ?? data?.cost ?? 0;
  if (task.status_code !== 20000) {
    const error = new SeoDataError(`DataForSEO refused the request: ${task.status_message} (code ${task.status_code})`);
    (error as SeoDataError & { cost?: number }).cost = cost;
    throw error;
  }
  return { result: task.result?.[0] ?? {}, cost };
}

// ── What was asked ─────────────────────────────────────────────────────────

export interface SeoRequest {
  view: SeoView;
  /** Keywords, or one domain for `ranked` */
  terms: string[];
  limit: number;
  minVolume: number | null;
  maxDifficulty: number | null;
  location: number;
  language: string;
}

function numberOption(args: string[], name: string): number | null {
  const i = args.indexOf(`--${name}`);
  if (i < 0) return null;
  const n = Number(args[i + 1]);
  if (!Number.isFinite(n) || n < 0) throw new SeoDataError(`--${name} needs a number`);
  return n;
}

const OPTIONS_WITH_VALUE = ["limit", "min-volume", "max-kd", "location", "language"];

/** Reads `<view> <term>... [--limit n] [--min-volume n] [--max-kd n] [--location code] [--language code]` */
export function parseSeoRequest(args: string[]): SeoRequest {
  const [view, ...rest] = args;
  if (!SEO_VIEWS.includes(view as SeoView)) {
    throw new SeoDataError(`seo: the first word is one of ${SEO_VIEWS.join(", ")} (or "budget")`);
  }
  const terms = rest
    .filter((a, i) => !a.startsWith("--") && !OPTIONS_WITH_VALUE.includes((rest[i - 1] ?? "").replace(/^--/, "")))
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const unknown = rest.find((a) => a.startsWith("--") && !OPTIONS_WITH_VALUE.includes(a.slice(2)));
  if (unknown) throw new SeoDataError(`seo: unknown option ${unknown}. Options: ${OPTIONS_WITH_VALUE.map((o) => `--${o}`).join(", ")}`);

  const single = view === "suggestions" || view === "related" || view === "serp" || view === "ranked";
  if (terms.length === 0) throw new SeoDataError(`seo ${view}: give ${view === "ranked" ? "a domain (example.com)" : single ? "one keyword, in quotes" : "one or more keywords, each in quotes"}`);
  if (single && terms.length > 1) throw new SeoDataError(`seo ${view}: one ${view === "ranked" ? "domain" : "keyword"} at a time (put a keyword of several words in quotes)`);
  if (terms.length > 200) throw new SeoDataError(`seo ${view}: at most 200 keywords in one request`);
  for (const term of terms) if (term.length > 80) throw new SeoDataError(`seo ${view}: "${term.slice(0, 30)}…" is over 80 characters`);
  if (view === "ranked" && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(terms[0].replace(/^www\./, ""))) {
    throw new SeoDataError(`seo ranked: "${terms[0]}" is not a domain (example.com, no https://)`);
  }

  const maxLimit = view === "serp" ? 30 : 300;
  const fallback = view === "serp" ? 10 : view === "related" ? 60 : 100;
  const limit = Math.round(Math.min(Math.max(numberOption(rest, "limit") ?? fallback, view === "serp" ? 10 : 5), maxLimit));
  const location = numberOption(rest, "location") ?? DEFAULT_LOCATION;
  const languageAt = rest.indexOf("--language");
  const language = languageAt >= 0 ? (rest[languageAt + 1] ?? "") : DEFAULT_LANGUAGE;
  if (!/^[a-z]{2}$/.test(language)) throw new SeoDataError("--language is a two-letter code, like en");

  return {
    view: view as SeoView,
    terms: view === "ranked" ? [terms[0].replace(/^www\./, "")] : terms,
    limit,
    minVolume: numberOption(rest, "min-volume"),
    maxDifficulty: numberOption(rest, "max-kd"),
    location,
    language,
  };
}

/** The most a request can cost, for the ceiling check before it is sent. The ledger records the real cost. */
export function estimateCost(request: SeoRequest): number {
  if (request.view === "serp") return 0.01;
  if (request.view === "overview") return 0.01 + 0.0001 * request.terms.length;
  return 0.01 + 0.0001 * request.limit;
}

// ── Reading the rows ───────────────────────────────────────────────────────

export interface KeywordRow {
  keyword: string;
  volume: number | null;
  difficulty: number | null;
  cpc: number | null;
  /** Advertiser competition, 0 to 1 (not ranking difficulty) */
  competition: number | null;
  intent: string | null;
  /** Monthly searches, oldest first, when the answer carries them */
  trend: number[] | null;
}

type Dict = Record<string, unknown>;
const dict = (value: unknown): Dict => (value && typeof value === "object" ? (value as Dict) : {});
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

/** One keyword row, whatever the endpoint nests it under */
function keywordRow(raw: unknown): KeywordRow | null {
  const item = dict(raw);
  const data = item.keyword_data ? dict(item.keyword_data) : item;
  const keyword = typeof data.keyword === "string" ? data.keyword : null;
  if (!keyword) return null;
  const info = dict(data.keyword_info);
  const monthly = Array.isArray(info.monthly_searches)
    ? (info.monthly_searches as Dict[])
        .map((m) => ({ at: (num(m.year) ?? 0) * 12 + (num(m.month) ?? 0), n: num(m.search_volume) }))
        .filter((m): m is { at: number; n: number } => m.n !== null)
        .sort((a, b) => a.at - b.at)
        .map((m) => m.n)
    : null;
  return {
    keyword,
    volume: num(info.search_volume),
    difficulty: num(dict(data.keyword_properties).keyword_difficulty),
    cpc: num(info.cpc),
    competition: num(info.competition),
    intent: typeof dict(data.search_intent_info).main_intent === "string" ? (dict(data.search_intent_info).main_intent as string) : null,
    trend: monthly && monthly.length ? monthly : null,
  };
}

export interface SerpRow {
  position: number;
  type: string;
  domain: string | null;
  title: string | null;
  url: string | null;
  /** Questions of a "People also ask" box */
  questions?: string[];
}

export interface RankedRow extends KeywordRow {
  position: number | null;
  url: string | null;
}

export interface CompetitorRow {
  domain: string;
  keywords: number;
  averagePosition: number | null;
  estimatedTraffic: number | null;
}

export interface SeoAnswer {
  request: SeoRequest;
  cost: number;
  keywords?: KeywordRow[];
  serp?: SerpRow[];
  ranked?: RankedRow[];
  competitors?: CompetitorRow[];
  /** How many rows DataForSEO has in all for this request */
  total: number | null;
}

function keywordFilters(request: SeoRequest, prefix = ""): unknown[] | undefined {
  const filters: unknown[] = [];
  if (request.minVolume !== null) filters.push([`${prefix}keyword_info.search_volume`, ">=", request.minVolume]);
  if (request.maxDifficulty !== null) {
    if (filters.length) filters.push("and");
    filters.push([`${prefix}keyword_properties.keyword_difficulty`, "<=", request.maxDifficulty]);
  }
  return filters.length ? filters : undefined;
}

/**
 * Where a result really lives. Google now hands some results out behind a redirect
 * (google.com/goto?url=…), and DataForSEO then reports "google.com" as the domain: the
 * site is still readable in the breadcrumb ("https://example.com › tools › name") and in
 * website_name, so it is taken from there.
 */
function resultAddress(raw: Dict): { domain: string | null; url: string | null } {
  const url = (raw.url as string) ?? null;
  const domain = (raw.domain as string) ?? null;
  if (!url || !/^https?:\/\/(www\.)?google\.[a-z.]+\/goto\?/.test(url)) return { domain, url };
  const crumb = String(raw.breadcrumb ?? "");
  const host = crumb.match(/^https?:\/\/([^\s›/]+)/)?.[1] ?? (typeof raw.website_name === "string" && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(raw.website_name) ? raw.website_name : null);
  if (!host) return { domain: null, url: null };
  const trail = crumb.split("›").slice(1).map((part) => part.trim()).filter((part) => part && !part.endsWith("..."));
  return { domain: host.replace(/^www\./, ""), url: `https://${host}${trail.length ? `/${trail.join("/")}` : ""}` };
}

export async function runSeoRequest(credentials: SeoCredentials, request: SeoRequest): Promise<SeoAnswer> {
  const place = { location_code: request.location, language_code: request.language };
  const labs = "dataforseo_labs/google/";

  if (request.view === "serp") {
    const { result, cost } = await dataforseo(credentials, "serp/google/organic/live/advanced", {
      keyword: request.terms[0],
      ...place,
      device: "desktop",
      depth: request.limit,
    });
    const serp: SerpRow[] = [];
    for (const raw of (result.items as Dict[] | undefined) ?? []) {
      const type = String(raw.type ?? "");
      const position = num(raw.rank_absolute) ?? 0;
      if (type === "organic" || type === "featured_snippet") {
        serp.push({ position, type, title: (raw.title as string) ?? null, ...resultAddress(raw) });
      } else if (type === "people_also_ask") {
        const questions = ((raw.items as Dict[] | undefined) ?? []).map((q) => String(q.title ?? "")).filter(Boolean);
        serp.push({ position, type, domain: null, title: null, url: null, questions });
      } else if (type) {
        serp.push({ position, type, domain: (raw.domain as string) ?? null, title: (raw.title as string) ?? null, url: null });
      }
    }
    return { request, cost, serp, total: num(result.se_results_count) };
  }

  if (request.view === "ranked") {
    const { result, cost } = await dataforseo(credentials, `${labs}ranked_keywords/live`, {
      target: request.terms[0],
      ...place,
      limit: request.limit,
      item_types: ["organic"],
      filters: keywordFilters(request, "keyword_data."),
      order_by: ["keyword_data.keyword_info.search_volume,desc"],
    });
    const ranked: RankedRow[] = [];
    for (const raw of (result.items as Dict[] | undefined) ?? []) {
      const row = keywordRow(raw);
      if (!row) continue;
      const element = dict(dict(raw.ranked_serp_element).serp_item);
      ranked.push({ ...row, position: num(element.rank_absolute), url: typeof element.url === "string" ? element.url : null });
    }
    return { request, cost, ranked, total: num(result.total_count) };
  }

  if (request.view === "competitors") {
    const { result, cost } = await dataforseo(credentials, `${labs}serp_competitors/live`, {
      keywords: request.terms,
      ...place,
      limit: request.limit,
      item_types: ["organic"],
    });
    const competitors: CompetitorRow[] = ((result.items as Dict[] | undefined) ?? []).map((raw) => ({
      domain: String(raw.domain ?? ""),
      keywords: num(raw.keywords_count) ?? 0,
      averagePosition: num(raw.avg_position),
      estimatedTraffic: num(raw.etv),
    }));
    return { request, cost, competitors, total: num(result.total_count) };
  }

  const byVolume = ["keyword_info.search_volume,desc"];
  let endpoint: string;
  let body: Record<string, unknown>;
  if (request.view === "ideas") {
    endpoint = "keyword_ideas/live";
    body = { keywords: request.terms, ...place, limit: request.limit, include_serp_info: false, filters: keywordFilters(request), order_by: byVolume };
  } else if (request.view === "suggestions") {
    endpoint = "keyword_suggestions/live";
    body = { keyword: request.terms[0], ...place, limit: request.limit, filters: keywordFilters(request), order_by: byVolume };
  } else if (request.view === "related") {
    endpoint = "related_keywords/live";
    body = { keyword: request.terms[0], ...place, limit: request.limit, depth: 2, filters: keywordFilters(request, "keyword_data.") };
  } else {
    endpoint = "keyword_overview/live";
    body = { keywords: request.terms, ...place };
  }
  const { result, cost } = await dataforseo(credentials, `${labs}${endpoint}`, body);
  const keywords = ((result.items as unknown[] | undefined) ?? []).map(keywordRow).filter((row): row is KeywordRow => row !== null);
  return { request, cost, keywords, total: num(result.total_count) };
}

// ── What the agent reads ───────────────────────────────────────────────────

const n = (value: number | null): string => (value === null ? "–" : Math.round(value).toLocaleString("en-US"));
const cell = (value: unknown, max = 90): string => String(value ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, max);

/** Rising, falling or flat over the last year, from the monthly figures */
function trendWord(trend: number[] | null): string {
  if (!trend || trend.length < 6) return "–";
  const half = Math.floor(trend.length / 2);
  const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / Math.max(list.length, 1);
  const before = avg(trend.slice(0, half));
  const after = avg(trend.slice(half));
  if (before === 0) return after > 0 ? "rising" : "–";
  const change = (after - before) / before;
  return change > 0.25 ? "rising" : change < -0.25 ? "falling" : "flat";
}

const TITLES: Record<SeoView, (r: SeoRequest) => string> = {
  ideas: (r) => `Keyword ideas around ${r.terms.map((t) => `"${t}"`).join(", ")}`,
  suggestions: (r) => `Searches that contain "${r.terms[0]}"`,
  related: (r) => `Searches related to "${r.terms[0]}"`,
  overview: (r) => `Volume and difficulty of ${r.terms.length} keyword(s)`,
  serp: (r) => `Google's first results for "${r.terms[0]}"`,
  ranked: (r) => `What ${r.terms[0]} ranks for`,
  competitors: (r) => `Sites that rank for ${r.terms.map((t) => `"${t}"`).join(", ")}`,
};

export function seoAnswerMarkdown(answer: SeoAnswer): string {
  const r = answer.request;
  const out: string[] = [`# ${TITLES[r.view](r)}`, ""];
  out.push(
    `Google, location ${r.location}${r.location === DEFAULT_LOCATION ? " (United States)" : ""}, language ${r.language}. ` +
      "Volume is searches a month, averaged over the last year. Difficulty (KD) is DataForSEO's score from 0 to 100 of how hard the first page is: " +
      "under 20 is within reach of a new site, 20 to 40 takes a strong page and some links, above 40 is a long game. " +
      "These are DataForSEO's figures, not Google's: quote them as estimates.",
  );
  out.push("");

  if (answer.keywords) {
    if (answer.keywords.length === 0) out.push("(no keyword came back: widen the filters or change the seed)");
    else {
      out.push("| Keyword | Volume | KD | Intent | Trend | CPC |");
      out.push("|---|---:|---:|---|---|---:|");
      for (const k of answer.keywords) {
        out.push(`| ${cell(k.keyword)} | ${n(k.volume)} | ${n(k.difficulty)} | ${k.intent ?? "–"} | ${trendWord(k.trend)} | ${k.cpc === null ? "–" : `$${k.cpc.toFixed(2)}`} |`);
      }
      if (answer.total !== null && answer.total > answer.keywords.length) {
        out.push("");
        out.push(`${answer.keywords.length} of ${n(answer.total)} shown, by volume. Narrow with --min-volume and --max-kd rather than asking for more rows.`);
      }
    }
  }

  if (answer.serp) {
    if (answer.serp.length === 0) out.push("(no result came back)");
    for (const row of answer.serp) {
      if (row.type === "people_also_ask") {
        out.push(`- People also ask: ${(row.questions ?? []).map((q) => `"${cell(q, 120)}"`).join(" · ") || "(no question read)"}`);
      } else if (row.type === "organic" || row.type === "featured_snippet") {
        out.push(`- ${row.position}. ${row.type === "featured_snippet" ? "[featured snippet] " : ""}${cell(row.domain, 50)} · ${cell(row.title, 110)}\n  ${cell(row.url, 160)}`);
      } else {
        out.push(`- ${row.position}. [${row.type.replace(/_/g, " ")}]${row.domain ? ` ${cell(row.domain, 50)}` : ""}`);
      }
    }
    out.push("");
    out.push("Lines in brackets are Google's own blocks (AI overview, videos, images, a knowledge panel): they push the links down and tell you what format Google answers this search with.");
  }

  if (answer.ranked) {
    if (answer.ranked.length === 0) out.push("(DataForSEO knows no ranking keyword for this domain with these filters)");
    else {
      out.push("| Keyword | Volume | KD | Their position | Their page |");
      out.push("|---|---:|---:|---:|---|");
      for (const k of answer.ranked) out.push(`| ${cell(k.keyword)} | ${n(k.volume)} | ${n(k.difficulty)} | ${n(k.position)} | ${cell(k.url, 100)} |`);
      if (answer.total !== null && answer.total > answer.ranked.length) {
        out.push("");
        out.push(`${answer.ranked.length} of ${n(answer.total)} shown, by volume.`);
      }
    }
  }

  if (answer.competitors) {
    if (answer.competitors.length === 0) out.push("(no site came back)");
    else {
      out.push("| Site | Of these keywords, ranks for | Average position | Estimated visits a month from them |");
      out.push("|---|---:|---:|---:|");
      for (const c of answer.competitors) out.push(`| ${cell(c.domain, 60)} | ${c.keywords} | ${c.averagePosition === null ? "–" : c.averagePosition.toFixed(1)} | ${n(c.estimatedTraffic)} |`);
    }
  }

  return out.join("\n");
}
