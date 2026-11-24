# Deployment

Build with `npm ci && npm run build` and host `dist/` on a static provider configured to rewrite unknown paths to `/index.html`. For a mock demo, set `VITE_DATA_MODE=mock`. For Supabase, set the public project URL and anon key at build time, apply migrations through a protected deployment process, and implement/test the unfinished repositories first. Never expose service-role credentials.

No hosting resource has been created and no mainland-China accessibility has been tested. Verify provider, DNS, TLS, assets, and Supabase connectivity from mainland China before choosing production hosting. The app uses no runtime font/CDN dependency.
