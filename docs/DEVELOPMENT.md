# Development

Use Node 22 and npm. Copy `.env.example` to `.env.local`; mock mode needs no credentials. Run `npm ci`, then `npm run dev`. Create `.college-cup-member` with your actual `A`, `B`, or `C` before substantive work. Read `AGENTS.md`, `DESIGN.md`, and your feature README. Useful checks: `npm run check`, `npm run test:e2e`, `npm run ai:validate`, `npm run ai:report`.

Mock accounts are selected through the landing-page demo role switcher and confer no backend privileges. Shared dependencies/contracts/schema require coordination. Use new migrations only. Tests cover rendering/navigation/localization, mock data, guards, shared components, and scoring contract; local database integration requires a separately configured Supabase environment.

## Visual system

Kanit, Inter, Teko and Noto Sans SC are bundled locally through `@fontsource/*` dependencies. Shared pointer and media primitives live in `src/components/motion/interactions.tsx`; preview them at `/dev/design-system`. Use `ImagePlaceholder` until an authorized photograph and its credit/permission metadata are supplied. Do not place remote image or font URLs in runtime code. Pointer interactions must remain optional, use motion values or CSS variables, and have touch/reduced-motion fallbacks.
