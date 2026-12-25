import { createClient } from "@supabase/supabase-js";

// Bloomia shares its Supabase project with other apps, so everything it owns
// there is prefixed bloomia_: the tables bloomia_protocol_orders and
// bloomia_funnel_events, and the function bloomia_merge_intake_data.
// (bloomia_orders, bloomia_leads and bloomia_config belong to another app.)
// The full definition is in supabase/schema.sql.

export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);
