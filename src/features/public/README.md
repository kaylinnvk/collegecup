# Public site (Developer A)

Guest-facing discovery: events, competitions, matches and photo highlights.

| Route               | Page              | Data                                                   |
| ------------------- | ----------------- | ------------------------------------------------------ |
| `/competitions`     | `EventsPage`      | `listCompetitions`, `listMatches` (live and scheduled) |
| `/competitions/:id` | `CompetitionPage` | `getCompetition`, `listMatches({ competitionId })`     |
| `/matches/:id`      | `MatchPage`       | `getMatch`, `getCompetition`                           |
| `/highlights`       | `HighlightsPage`  | static catalog in `data/highlights.ts`                 |
| `/events`           | legacy redirect   | goes to `/competitions`                                |

## Rules

- Read through `repositories.sports` only. Cursor pages are merged by `collectPages` in `lib/sportsRead.ts`.
- Query keys start with `['sports-content', 'public']`, so admin publishing (which invalidates `['sports-content']`) refreshes these views.
- Copy lives in the `public` i18n namespace (English and Chinese must stay in step). Competition, sport and college names come from the data in the viewer's language.
- Dates display in campus time (`Asia/Shanghai`).
- `FixtureCard` and `MatchPage` render the shared `MatchCard` without scores. Add `score` once the results contract exists.

## Photos

Originals stay in `public/images/photography/`. Run `npm install --no-save sharp@0.34 && node scripts/optimize-media.mjs` to regenerate WebP variants and `data/highlight-media.json` after adding or changing a source photo, then add the photo to `data/highlights.ts` and a description under `photos.<id>` in both language files. Describe only what is visible; do not name an event, date or college until provenance is recorded. Set `credit` when the photographer or rights holder is known.
