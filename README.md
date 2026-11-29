# College Cup | 书院杯

Bilingual, mock-first foundation for a campus engagement and inter-college championship platform. All bundled events, rankings, accounts, emblems, and results are simulated—not official CUHKSZ information.

## Start

```bash
nvm use
npm ci
copy .env.example .env.local
npm run dev
```

Mock mode works without credentials. See `CONTRIBUTING.md` for the three-developer workflow, `FEATURE_OWNERSHIP.md` for surface boundaries, `docs/DEVELOPMENT.md` for local development, `docs/DATABASE.md` for the local Supabase Auth and profile foundation, and `AGENTS.md` for repository rules. Run `npm run check` for the full local verification pipeline. Supabase mode supports the account flows. Sports data adapters remain deferred.
