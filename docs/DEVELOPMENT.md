# Development

Use Node 22 and npm. Copy `.env.example` to `.env.local`; mock mode needs no credentials. Run `npm ci`, then `npm run dev`. Create `.college-cup-member` with your actual `A`, `B`, or `C` before substantive work. Read `AGENTS.md`, `DESIGN.md`, and your feature README. Useful checks: `npm run check`, `npm run test:e2e`, `npm run ai:validate`, `npm run ai:report`.

Mock mode starts with the demo student. At `/login`, use `student@example.invalid` and `collegecup-demo`. Those credentials apply only to mock mode. Shared dependencies/contracts/schema require coordination. Use new migrations only.

## Supabase mode for authentication

Follow [Local Supabase](DATABASE.md#local-supabase) to start the isolated stack and apply migrations. In the ignored `.env.local`, set `VITE_DATA_MODE=supabase`, `VITE_SUPABASE_URL=http://127.0.0.1:54321`, and `VITE_SUPABASE_ANON_KEY` to the local publishable or legacy anon key. Vite rejects unexpected Supabase browser settings and non-public key formats before serving or bundling the app. Keep privileged credentials out of all `VITE_` variables. Start Vite with `npm run dev` and use `http://localhost:5173` or `http://127.0.0.1:5173` so confirmation redirects match the local Auth allowlist.

Register with email and password and open the confirmation message in Mailpit at `http://127.0.0.1:54324`. After sign-in, unaffiliated users can request a college on the onboarding or profile page. A verified college remains effective while a replacement request is pending. An administrator can approve or reject requests at `/admin/users`. Role changes are exposed through a protected database operation without a general user-management UI. Sign out from the profile or affiliation review page. Supabase manages session restoration and token refresh. Password recovery is deferred.

Supabase mode serves real account data and the college directory. The signed-in home exposes account navigation while sports data is pending. Unimplemented repositories report errors rather than reading mocks. Mock mode retains the prototype public, sports and student content.

Run `npm test` for Vitest and `npm run test:e2e` for the Chromium mock application suite. The [database guide](DATABASE.md#verification) covers tests that actually use PostgreSQL and local Supabase Auth/Data API. CI does not start Supabase today.

## Visual system

Kanit, Inter, Teko and Noto Sans SC are bundled locally through `@fontsource/*` dependencies. Shared pointer and media primitives live in `src/components/motion/interactions.tsx`; preview them at `/dev/design-system`. Use `ImagePlaceholder` until an authorized photograph and its credit/permission metadata are supplied. Do not place remote image or font URLs in runtime code. Pointer interactions must remain optional, use motion values or CSS variables, and have touch/reduced-motion fallbacks.
