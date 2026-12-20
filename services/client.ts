/**
 * Modified 2026-12-20 for an unofficial MoonBox replica.
 * Original work: moayuisuda/two-moons (GPL-3.0).
 *
 * Uses the original Supabase client only when both SUPABASE_URL and
 * SUPABASE_ANON_KEY are provided. Otherwise uses the local replica database.
 */
import { createClient } from "@supabase/supabase-js";
import { localClient } from "./localClient";

const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseKey = process.env.SUPABASE_ANON_KEY?.trim();

export const client =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey)
    : (localClient as any);
