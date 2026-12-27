// The one-off keyword research behind the editorial plan (content/blog/EDITORIAL-PLAN.md).
//
//   npx tsx scripts/system/seo-research.ts <view> <term>… [--limit n] [--min-volume n] [--max-kd n]
//   npx tsx scripts/system/seo-research.ts budget
//
// Same views and same answers as the agents' `sys.mjs seo` (lib/system/dataforseo.ts),
// but run from the owner's computer and charged to a budget of its own: the owner
// allowed $3, once, to build the plan. That ceiling is PLAN_BUDGET_USD below, and what
// was spent is kept next to the answers, in content/blog/research/ledger.json. Once the
// budget is used this script refuses everything: the daily research is the SEO agent's,
// through the site, under its own ceiling (lib/system/seo.ts).
//
// Every answer is also saved as JSON in content/blog/research/, so nothing has to be
// paid for twice. Needs DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD in .env.local.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SeoDataError, estimateCost, parseSeoRequest, runSeoRequest, seoAnswerMarkdown } from "../../lib/system/dataforseo";

const PLAN_BUDGET_USD = 3;
const DIR = "content/blog/research";
const LEDGER = `${DIR}/ledger.json`;

interface Ledger {
  budgetUsd: number;
  spentUsd: number;
  calls: { at: string; request: string; costUsd: number; file: string | null }[];
}

function fromEnvFile(name: string): string | undefined {
  if (!existsSync(".env.local")) return undefined;
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && match[1] === name) return match[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return undefined;
}

function readLedger(): Ledger {
  if (!existsSync(LEDGER)) return { budgetUsd: PLAN_BUDGET_USD, spentUsd: 0, calls: [] };
  return JSON.parse(readFileSync(LEDGER, "utf8")) as Ledger;
}

function writeLedger(ledger: Ledger) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
}

async function main() {
  const args = process.argv.slice(2);
  const ledger = readLedger();
  const left = () => Math.max(0, PLAN_BUDGET_USD - ledger.spentUsd);

  if (args[0] === "budget" || args.length === 0) {
    console.log(`Plan research: $${ledger.spentUsd.toFixed(3)} spent of $${PLAN_BUDGET_USD.toFixed(2)} in ${ledger.calls.length} request(s); $${left().toFixed(3)} left.`);
    return;
  }

  const login = process.env.DATAFORSEO_LOGIN ?? fromEnvFile("DATAFORSEO_LOGIN");
  const password = process.env.DATAFORSEO_PASSWORD ?? fromEnvFile("DATAFORSEO_PASSWORD");
  if (!login || !password) throw new Error("DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD are missing from .env.local");

  const request = parseSeoRequest(args);
  const estimate = estimateCost(request);
  if (ledger.spentUsd + estimate > PLAN_BUDGET_USD + 1e-9) {
    throw new Error(`the plan's research budget does not cover this request: $${ledger.spentUsd.toFixed(3)} spent of $${PLAN_BUDGET_USD.toFixed(2)}, and this one may cost up to $${estimate.toFixed(3)}.`);
  }

  const label = `${request.view} ${request.terms.join(" | ")}`.slice(0, 160);
  // Booked before the request leaves: an answer that never comes back still counts
  ledger.spentUsd = Number((ledger.spentUsd + estimate).toFixed(4));
  const entry = { at: new Date().toISOString(), request: label, costUsd: estimate, file: null as string | null };
  ledger.calls.push(entry);
  writeLedger(ledger);

  try {
    const answer = await runSeoRequest({ login, password }, request);
    const name = `${String(ledger.calls.length).padStart(2, "0")}-${request.view}-${request.terms[0].replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}.json`;
    writeFileSync(`${DIR}/${name}`, `${JSON.stringify(answer, null, 2)}\n`);
    ledger.spentUsd = Number((ledger.spentUsd - estimate + answer.cost).toFixed(4));
    entry.costUsd = answer.cost;
    entry.file = name;
    writeLedger(ledger);
    console.log(seoAnswerMarkdown(answer));
    console.log(`\n_Cost of this request: $${answer.cost.toFixed(4)} · plan research $${ledger.spentUsd.toFixed(3)} of $${PLAN_BUDGET_USD.toFixed(2)} · saved ${DIR}/${name}_`);
  } catch (err) {
    if (err instanceof SeoDataError) {
      const cost = (err as SeoDataError & { cost?: number }).cost ?? 0;
      ledger.spentUsd = Number((ledger.spentUsd - estimate + cost).toFixed(4));
      entry.costUsd = cost;
      writeLedger(ledger);
    }
    throw err;
  }
}

main().catch((err) => {
  console.error(`Error: ${err instanceof Error ? err.message : err}`);
  process.exit(1);
});
