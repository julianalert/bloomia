// The one thing the shared kit asks of this site's server: how to open its database with
// the service-role key. This file is Bloomia's own: the kit never replaces it.
// It is the same client the rest of the site uses (lib/supabase.ts).
import { supabase } from "../supabase";

/** Service-role client. Bypasses row level security: server use only */
export function database() {
  return supabase;
}
