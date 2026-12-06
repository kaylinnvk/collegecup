# Production public data

The repository contains schema migrations and a **local-only** demo seed. `supabase/seed.sql`
must not be run against a hosted project: its records are marked `is_demo` and it contains no
official competitions, fixtures, certified standings, or highlights.

## Safe deployment sequence

Run these commands from the repository root after confirming the project reference with the
database owner. They do not reset the database or load the local demo seed.

```powershell
supabase link --project-ref <production-project-ref>
supabase migration list --remote
supabase db push --dry-run --remote
supabase db push --remote
```

`202612060002_college_directory.sql` is idempotent and supplies the profile-affiliation college
directory. It inserts only missing slugs; it does not replace existing college rows, users, or
affiliations. Reload the onboarding page after the push to retrieve its database IDs.

Then run the read-only preflight in the Supabase SQL editor (or controlled `psql`) to determine
which existing records are visible to the public API:

```sql
select
  (select count(*) from public.colleges where not is_demo) as official_colleges,
  (select count(*) from public.seasons where is_active and not is_demo) as active_official_seasons,
  (select count(*) from public.competitions where status = 'published' and not is_demo) as published_competitions,
  (select count(*) from public.matches where visibility = 'published' and not is_demo) as published_matches;

select c.id, c.edition_key, c.status, c.is_demo, count(m.id) filter (where m.visibility = 'published') as published_matches
from public.competitions c
left join public.matches m on m.competition_id = c.id
group by c.id, c.edition_key, c.status, c.is_demo
order by c.created_at desc;

select id, name, is_active, is_demo
from public.seasons
order by starts_at desc;
```

## Idempotent data import

There is no authoritative production catalogue in this repository. Import the approved college,
season, sport, series, competition, slot, fixture, and media source through the existing
administrator workflow, using stable external IDs as idempotency keys. Do not convert the local
demo seed into official records and do not bulk-publish draft records.

For the existing rows already in the production database, the publication step is idempotent when
performed through the administrator UI/RPC: re-submitting the same versioned published record is
rejected or returns its existing state without duplicating it. Publish the competition first, then
each fixture. Certified standings are read-only public projections and become visible only after
the existing certification workflow completes.

After importing or publishing approved records, repeat the preflight above, then verify anonymous
API reads with the publishable key:

```powershell
supabase functions list --project-ref <production-project-ref>
```

`supabase functions list` is not required by the application; it is included only as a connectivity
check. The page-level verification is to open `/competitions`, `/standings`, and `/colleges` in a
signed-out browser after deployment. If the catalogue counts are zero, the correct result is the
application empty state, not fabricated content.

## Highlights

Highlights currently come from a local illustrative photo catalogue; no highlights table or
approved production import exists in the checked-in schema. Do not publish those catalogue names,
dates, placings, or photos as official history. A verified media source and an approved schema
change are required before Highlights can use the database.
