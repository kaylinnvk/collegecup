# Contributing to College Cup

Use Node 22 and npm. Read `AGENTS.md`, `PRODUCT.md`, `DESIGN.md`, `docs/COMPONENTS.md`, `FEATURE_OWNERSHIP.md`, and your feature README before editing.

## First-time setup

```powershell
git clone <repository-url> collegecup
cd collegecup
nvm use
npm ci
Copy-Item .env.example .env.local
Set-Content .college-cup-member A # use B or C for your actual assignment
npm run dev
```

Mock mode is the default and needs no credentials. Do not place service-role credentials in `.env.local` or browser code. See `docs/DATABASE.md` for the deferred Supabase/auth integration plan.

## Daily workflow

```powershell
git switch main
git pull --ff-only origin main
git switch -c feat/championship-short-description # A
# git switch -c feat/events-short-description     # B
# git switch -c feat/student-short-description    # C
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npm run ai:validate
git status
git add <intended-files>
git commit -m "feat(scope): short description"
git push -u origin HEAD
```

Open a pull request against `main` using `.github/pull_request_template.md`. Include actual check results, update your dated AI log, and request review from every owner affected by shared contracts, schema, components, or configuration. Do not stage or commit unrelated work.

## AI collaboration log

Before substantive work, set `.college-cup-member` to your actual A/B/C assignment and append to `docs/ai-logs/person-{a|b|c}/YYYY-MM-DD.md` using the template. Record the AI tool/model, task and prompt summary, generated changes, human review/decisions, tests run, corrections or rejected suggestions, outcomes, and limitations. Preserve existing entries, redact credentials, and run `npm run ai:validate` before requesting review.

## Checks and formatting

`npm run format` writes formatting; use `npm run format:check` in review and CI. `npm run check` runs the full local verification pipeline. Run `npm run test:e2e` when a route or browser behavior changes; it requires Playwright's browser setup.
