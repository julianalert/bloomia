// What this site is, for the files of the shared kit (lib/system/KIT.json lists them).
// This file is Bloomia's own: the kit never replaces it. Plain constants only: host.ts
// may be read outside the server, so nothing here may import server code.
import type { SiteConfig } from "./site-types";

const SITE_URL = "https://www.getbloomia.com";

export const SITE: SiteConfig = {
  name: "Bloomia",
  url: SITE_URL,
  domain: "getbloomia.com",
  // The agents' dashboard is quizOS: the links in the emails this site sends open there.
  // This site never had a dashboard of its own, so the cookie is never set.
  system: { url: "https://quizos-seven.vercel.app/p/bloomia", cookie: "bloomia_system" },
  // `agent` is `connector.tokenLabel` in quizOS's projects/bloomia/project.json: the two stay the same
  tokens: { agent: "bloomia-system-agent-v1" },
  // Bloomia shares its Supabase project with other apps: every table it owns carries the prefix bloomia_
  tables: {
    items: "bloomia_system_items",
    linkProspects: "bloomia_link_prospects",
    linkMessages: "bloomia_link_messages",
    linkWins: "bloomia_link_wins",
    linkSuppressions: "bloomia_link_suppressions",
  },
  setup: {
    items: "run supabase/agents.sql in the Supabase SQL editor: it creates the agents' table and is safe to run again (the same block ends supabase/schema.sql).",
    links: "Bloomia has no Link Builder yet: its tables are not in supabase/schema.sql.",
  },
  mail: {
    brand: "#a51947",
    font: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    mono: "ui-monospace, Menlo, monospace",
    // The address verified with Resend, the one every other email of the site leaves from
    from: () => "hello@getbloomia.com",
  },
  // Bloomia has no Link Builder (2026-12-27). These are here because the kit's type asks for
  // them; before that agent is ever switched on, the owner writes the real postal line.
  outreach: {
    fromName: "Carine from Bloomia",
    postal: "",
  },
  links: {
    exampleDomain: "examplemenopauseblog.org",
    signOffs: ["carine", "the bloomia team", "bloomia"],
    lint: [
      [/\bA\.?I\b|artificial intelligence|chatgpt|language model/i, "a mention of AI: outreach never mentions it"],
      [/\b(cure|cures|cured|treats?|reverses?|eliminates?)\b/i, "a medical promise: Bloomia is wellness guidance, never a treatment"],
      [/\b(i am|i['’]m|as) an? (doctor|physician|nurse|clinician|dietitian|nutritionist)\b|\bour (doctors?|clinicians?|medical team)\b/i, "a credential nobody here holds: no clinician works at Bloomia"],
    ],
    mention: /bloomia/i,
    test: {
      subject: "Test: a dead link on your resources page",
      body: `Your resources page links to a guide that now leads to an error page. We keep a free perimenopause symptom check that covers the same ground: ${SITE_URL}/assessment

If it is useful to your readers, it could stand in for the dead link. Either way, I thought you would want to know about the broken one.`,
    },
  },
};
