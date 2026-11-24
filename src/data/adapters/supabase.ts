import { createClient } from '@supabase/supabase-js';
import { env } from '@/config/env';

export function getSupabaseClient() {
  if (env.VITE_DATA_MODE !== 'supabase' || !env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY)
    throw new Error(
      'Supabase is not configured. Set explicit credentials and VITE_DATA_MODE=supabase.',
    );
  return createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
}

// Feature owners implement repositories against the versioned schema. Intentionally no mock fallback.
