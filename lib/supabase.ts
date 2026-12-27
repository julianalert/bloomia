import { createClient } from "@supabase/supabase-js";

// Bloomia shares its Supabase project with other apps, so everything it owns
// there is prefixed bloomia_: the tables bloomia_protocol_orders and
// bloomia_funnel_events, and the function bloomia_merge_intake_data.
// (bloomia_orders, bloomia_leads and bloomia_config belong to another app.)
// The full definition is in supabase/schema.sql.

//
// Every read goes to the database, never to a stored copy. Next.js keeps the answer
// to a server-side fetch (Vercel's Data Cache) with no expiry, even on pages marked
// force-dynamic, so without `cache: "no-store"` a buyer's page showed her order as it
// was the first time it was opened: a Protocol "being built" for good, an add-on she
// had paid for missing, a deleted order still there.

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) } }
);
