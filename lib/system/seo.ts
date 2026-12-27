// Server-only: the SEO agent's keyword research (`sys.mjs seo …`), and the ceiling on
// what it may spend in a day, on research and on the pictures of the blog posts.
//
// The keyword data comes from DataForSEO (lib/system/dataforseo.ts), which charges for
// every request. The pictures are drawn by scripts/blog/generate-images.ts with the
// OpenAI Images API, which charges for every picture; that script books each batch here
// before it draws anything (`seo pictures book <n>`). The owner set one budget for both
// (2026-12-27): $1.50 a day in all, of which keyword research may use $0.50 at most. The
// site holds it, per UTC day, and no agent can lift it:
//
//   DATAFORSEO_LOGIN, DATAFORSEO_PASSWORD   the account (the site's variables only)
//   SEO_DAILY_USD                           the ceiling per UTC day, research and pictures together, default 1.50
//   SEO_RESEARCH_DAILY_USD                  the most keyword research may take of it, default 0.50
//   SEO_PICTURE_USD                         what one picture is booked at, default 0.17
//
// What was spent each day is kept with the system's settings (store.ts). If the
// ledger cannot be read or written, nothing is spent.
import { SEO_VIEWS, SeoDataError, estimateCost, parseSeoRequest, runSeoRequest, seoAnswerMarkdown } from "./dataforseo";
import { getSetting, setSetting } from "./store";

export { SeoDataError };

const DEFAULT_DAILY_USD = 1.5;
const DEFAULT_RESEARCH_USD = 0.5;
// gpt-image-2, quality high, 1536×1024: $0.165 a picture at the list price of December 2026
const DEFAULT_PICTURE_USD = 0.17;
/** A post has a hero and one or two diagrams; a batch larger than this is a mistake */
const MAX_PICTURES_PER_BOOKING = 4;

function ownAmount(name: string, fallback: number, max: number): number {
  const own = Number(process.env[name]);
  return Number.isFinite(own) && own > 0 ? Math.min(own, max) : fallback;
}

/** The whole day's ceiling: keyword research and pictures together */
export function dailyCeiling(): number {
  return ownAmount("SEO_DAILY_USD", DEFAULT_DAILY_USD, 10);
}

/** The most keyword research may take of the day's ceiling */
export function researchCeiling(): number {
  return Math.min(ownAmount("SEO_RESEARCH_DAILY_USD", DEFAULT_RESEARCH_USD, 5), dailyCeiling());
}

export function pictureCost(): number {
  return ownAmount("SEO_PICTURE_USD", DEFAULT_PICTURE_USD, 2);
}

const today = () => new Date().toISOString().slice(0, 10);
const researchKey = (day = today()) => `seo_research_spend:${day}`;
const picturesKey = (day = today()) => `seo_pictures_spend:${day}`;

/** What keyword research cost today */
export async function spentToday(): Promise<number> {
  return Number(await getSetting(researchKey())) || 0;
}

export async function picturesSpentToday(): Promise<number> {
  return Number(await getSetting(picturesKey())) || 0;
}

/** What research may still spend: its own share, and never more than what is left of the day */
function researchLeft(research: number, pictures: number): number {
  return Math.max(0, Math.min(researchCeiling() - research, dailyCeiling() - research - pictures));
}

function costLine(cost: number, research: number, pictures: number): string {
  return (
    `_Cost of this request: $${cost.toFixed(3)} · keyword research today $${research.toFixed(2)} of $${researchCeiling().toFixed(2)} · ` +
    `$${researchLeft(research, pictures).toFixed(2)} left for research until midnight UTC._`
  );
}

async function budgetMarkdown(): Promise<string> {
  const [research, pictures] = await Promise.all([spentToday(), picturesSpentToday()]);
  const total = research + pictures;
  const left = Math.max(0, dailyCeiling() - total);
  return [
    `SEO budget today: $${total.toFixed(2)} spent of $${dailyCeiling().toFixed(2)}; $${left.toFixed(2)} left until midnight UTC.`,
    `- Keyword research: $${research.toFixed(2)} of $${researchCeiling().toFixed(2)} at most; $${researchLeft(research, pictures).toFixed(2)} left.`,
    `- Pictures of the posts: $${pictures.toFixed(2)}, booked at $${pictureCost().toFixed(2)} a picture; room for ${Math.floor((left + 1e-9) / pictureCost())} more today.`,
    "The owner set this ceiling: do not ask for more, plan your requests and your pictures.",
  ].join("\n");
}

/**
 * `seo pictures book <n>`: books n pictures before they are drawn, or refuses the batch.
 * `seo pictures release <n>`: gives back n booked pictures that were not drawn (the
 * image service failed). Called by scripts/blog/generate-images.ts, not by hand.
 */
async function picturesMarkdown(args: string[]): Promise<string> {
  const [action, rawCount] = args;
  const count = Number(rawCount);
  if ((action !== "book" && action !== "release") || !Number.isInteger(count) || count < 1 || count > MAX_PICTURES_PER_BOOKING) {
    throw new SeoDataError(`seo pictures: use "seo pictures book <n>" or "seo pictures release <n>", n from 1 to ${MAX_PICTURES_PER_BOOKING}. The picture script does it by itself.`);
  }
  const amount = count * pictureCost();
  // Reading the ledger first: if it cannot be read, this throws and nothing is drawn
  const [research, pictures] = await Promise.all([spentToday(), picturesSpentToday()]);

  if (action === "release") {
    const after = Math.max(0, pictures - amount);
    await setSetting(picturesKey(), after.toFixed(4));
    return `Released ${count} picture(s), $${amount.toFixed(2)}. Pictures today: $${after.toFixed(2)}.`;
  }

  const ceiling = dailyCeiling();
  if (research + pictures + amount > ceiling + 1e-9) {
    const room = Math.floor((ceiling - research - pictures + 1e-9) / pictureCost());
    throw new SeoDataError(
      `today's SEO budget does not cover ${count} picture(s) ($${amount.toFixed(2)}): $${(research + pictures).toFixed(2)} spent of $${ceiling.toFixed(2)}. ` +
        (room > 0 ? `There is room for ${room}: draw fewer with --only. ` : "") +
        "It starts again at midnight UTC. Do not publish a post without its hero picture: say so in your report.",
    );
  }
  const after = pictures + amount;
  await setSetting(picturesKey(), after.toFixed(4));
  return `Booked ${count} picture(s), $${amount.toFixed(2)}. SEO budget today: $${(research + after).toFixed(2)} of $${ceiling.toFixed(2)}.`;
}

const HELP = [
  "Keyword research, charged to the daily budget. The first word picks the view:",
  "",
  '- `seo ideas "<seed>" ["<seed>"…]`: keywords in the same field as the seeds, by volume. The widest net.',
  '- `seo suggestions "<seed>"`: searches that contain the seed, word for word. Long-tail questions.',
  '- `seo related "<seed>"`: what Google shows as related searches, two steps out.',
  '- `seo overview "<keyword>" ["<keyword>"…]`: volume, difficulty and intent of keywords you already have (up to 200). The cheapest way to check a list.',
  '- `seo serp "<keyword>"`: the first page of Google today: who ranks, featured snippet, the questions people also ask.',
  "- `seo ranked <domain>`: the keywords a site ranks for, by volume. How you find what works for a competitor.",
  '- `seo competitors "<keyword>" ["<keyword>"…]`: the sites that rank for those keywords.',
  "- `seo budget`: what is spent today, on research and on pictures, and what is left. Free.",
  "",
  "Options: --limit <rows> (default 100, at most 300), --min-volume <n>, --max-kd <n>, --location <code> (default 2840, United States), --language <code> (default en).",
  "A request costs about $0.01 plus $0.0001 per row; a results page about $0.005. Filter instead of asking for more rows.",
].join("\n");

export async function seoMarkdown(args: string[]): Promise<string> {
  const view = args[0];
  if (!view || view === "help") return HELP;

  if (view === "budget") return budgetMarkdown();
  if (view === "pictures") return picturesMarkdown(args.slice(1));

  if (!SEO_VIEWS.includes(view as (typeof SEO_VIEWS)[number])) throw new SeoDataError(`seo: unknown view "${view}".\n\n${HELP}`);

  const login = process.env.DATAFORSEO_LOGIN;
  const password = process.env.DATAFORSEO_PASSWORD;
  if (!login || !password) {
    throw new SeoDataError(
      "keyword data is not connected: DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD are missing from the site's variables. Say so in your report; only the owner can add them.",
    );
  }

  const request = parseSeoRequest(args);
  // Reading the ledger first: if it cannot be read, this throws and nothing is spent
  const [before, pictures] = await Promise.all([spentToday(), picturesSpentToday()]);
  const estimate = estimateCost(request);
  if (estimate > researchLeft(before, pictures) + 1e-9) {
    throw new SeoDataError(
      `today's keyword research budget does not cover this request: research $${before.toFixed(2)} of $${researchCeiling().toFixed(2)}, the whole SEO budget $${(before + pictures).toFixed(2)} of $${dailyCeiling().toFixed(2)}, and this one may cost up to $${estimate.toFixed(3)}. ` +
        "It starts again at midnight UTC. Ask for fewer rows (--limit), or work with what you already have.",
    );
  }
  // The estimate is booked before the request leaves, so two requests at once cannot both pass under the ceiling
  await setSetting(researchKey(), (before + estimate).toFixed(4));

  try {
    const answer = await runSeoRequest({ login, password }, request);
    const spent = Math.max(0, (await spentToday()) - estimate + answer.cost);
    await setSetting(researchKey(), spent.toFixed(4));
    return `${seoAnswerMarkdown(answer)}\n\n${costLine(answer.cost, spent, pictures)}`;
  } catch (err) {
    // A refused request is charged what DataForSEO says it cost (usually nothing); an unanswered one keeps the estimate
    if (err instanceof SeoDataError) {
      const cost = (err as SeoDataError & { cost?: number }).cost ?? 0;
      await setSetting(researchKey(), Math.max(0, (await spentToday()) - estimate + cost).toFixed(4));
    }
    throw err;
  }
}
