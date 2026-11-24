import { z } from 'zod';

const baseSchema = z.object({
  VITE_APP_NAME: z.string().default('College Cup'),
  VITE_DATA_MODE: z.enum(['mock', 'supabase']).default('mock'),
  VITE_SUPABASE_URL: z.string().optional(),
  VITE_SUPABASE_ANON_KEY: z.string().optional(),
});
const parsed = baseSchema.parse(import.meta.env);
if (
  parsed.VITE_DATA_MODE === 'supabase' &&
  (!parsed.VITE_SUPABASE_URL || !parsed.VITE_SUPABASE_ANON_KEY)
)
  throw new Error('Supabase mode requires VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
export const env = parsed;
