import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

function isSupabasePublicKey(key: string) {
  if (key.startsWith('sb_publishable_')) return true;
  const segments = key.split('.');
  if (segments.length !== 3 || !segments[1]) return false;
  try {
    const claims: unknown = JSON.parse(Buffer.from(segments[1], 'base64url').toString('utf8'));
    return (
      typeof claims === 'object' && claims !== null && 'role' in claims && claims.role === 'anon'
    );
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const supabase = loadEnv(mode, process.cwd(), 'VITE_SUPABASE_');
  const allowed = new Set(['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']);
  if (Object.entries(supabase).some(([name, value]) => value && !allowed.has(name))) {
    throw new Error('Only the Supabase URL and public key may be supplied to Vite.');
  }
  if (supabase.VITE_SUPABASE_ANON_KEY && !isSupabasePublicKey(supabase.VITE_SUPABASE_ANON_KEY)) {
    throw new Error('VITE_SUPABASE_ANON_KEY must be a publishable or legacy anon key.');
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    test: {
      env: { VITE_DATA_MODE: 'mock' },
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./tests/unit/setup.ts'],
      css: true,
      include: ['tests/{unit,integration}/**/*.{test,spec}.{ts,tsx}'],
    },
  };
});
