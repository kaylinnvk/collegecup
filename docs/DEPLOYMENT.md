# Deployment

Build with `npm ci && npm run build` and host `dist/` on a static provider configured to rewrite unknown paths to `/index.html`. For a mock demo, set `VITE_DATA_MODE=mock`. For Supabase, set the public project URL and anon key at build time, apply migrations through a protected deployment process, and implement/test the unfinished repositories first. Never expose service-role credentials.

No hosting resource has been created and no mainland-China accessibility has been tested. Verify provider, DNS, TLS, assets, and Supabase connectivity from mainland China before choosing production hosting. The app uses no runtime font/CDN dependency.

## Vercel with Supabase accounts

`vercel.json` sets the Vite build, `dist/` output and the SPA fallback (every path serves `/index.html`). Static files under `public/` are served before the rewrite.

1. **Create a Supabase project** (dashboard). Copy the project URL and the publishable key (`sb_publishable_…`) or legacy anon key. Never use the service-role or secret key in Vercel: `vite.config.ts` refuses any key that is not public.
2. **Apply migrations** from a trusted machine: `npx supabase login`, `npx supabase link --project-ref <ref>`, `npx supabase db push`. `db push` does not run `supabase/seed.sql`.
3. **Colleges.** Onboarding needs rows in `public.colleges`. `seed.sql` inserts them flagged `is_demo` along with demo sports and competitions; use it only for a staging project (`npx supabase db push --include-seed`). Production college rows need a reviewed migration.
4. **Auth URL configuration** (Supabase → Authentication → URL Configuration): Site URL `https://<vercel-domain>`; redirect URLs `https://<vercel-domain>/login`, and `https://*-<team>.vercel.app/login` if preview deployments should accept confirmation links. Sign-up sends a confirmation email that returns to `/login`.
5. **Email.** Supabase's built-in mailer is heavily rate-limited and meant for testing. Configure custom SMTP before opening sign-up to real users.
6. **Vercel project.** Import the GitHub repository (framework Vite, Node 22 from `engines`). Set environment variables for Production (and Preview if used): `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. They are baked in at build time, so redeploy after changing them.
7. **Smoke test** on the deployed URL: register, confirm the email, sign in, finish onboarding, refresh a deep link, sign out.

Supabase mode has no repository yet for rankings and college pages, events, points, student stats, or the sports list, match list and announcements. Those screens show their error state until adapters exist.

## Staging and mainland-China checklist (Developer A)

Nothing below has been executed yet: no hosting, domain or certificate exists. Do these in order and record the result next to each line before choosing production hosting.

1. **Build locally.** `npm ci && npm run build`, then `npm run audit:assets`. The audit lists every external host the build references (HTML, CSS and JavaScript). Fonts are bundled through `@fontsource`, so the only expected host is the Supabase project URL in non-mock builds. Test each listed host from mainland China.
2. **Pick candidate hosts.** Shortlist at least one provider with mainland or nearby (Hong Kong) edge locations and one without. Static hosting only needs SPA fallback: unknown paths must return `/index.html` with status 200.
3. **Check from inside mainland China**, on at least two carriers and a mobile network, using a person or a probe service located there (not a VPN, not a screenshot from outside):
   - the root page and a deep link such as `/competitions/<id>` load, including after a hard refresh;
   - `/images/highlights/*.webp` load; compare page weight on `/highlights` against the 250 KB per-image budget;
   - DNS resolves from the domain registrar's and a public resolver, and the TLS certificate chain validates;
   - for Supabase builds, the project URL answers over HTTPS, and sign-in and a public read succeed.
4. **Domain and ICP.** A domain served from mainland China hosting normally needs an ICP filing; confirm with the university and provider before committing. Hosting outside the mainland avoids the filing but needs the connectivity checks above.
5. **Headers and caching.** Serve `/assets/*` (hashed) and `/images/*` with long-lived `Cache-Control`, `index.html` with `no-cache`. Enable HTTPS redirect and HSTS only after the certificate is confirmed.
6. **Record the outcome** in `docs/ai-logs/` and here: provider, region, date tested, carriers, result.
