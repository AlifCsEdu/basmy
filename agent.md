# Agent Notes

These notes capture the current state of the Bas.my project so future sessions can jump in quickly.

## Data & Supabase
- `city_data(new)/` contains the canonical JSON bundles. The legacy `city_data/` is now treated as backup; both remain in the repo for reference.
- `lib/data/fetchers.ts` consolidates all dataset lookups. Supabase is the preferred source whenever `SUPABASE_URL`/`SUPABASE_ANON_KEY` are present; JSON is used as a fallback.
- Supabase schema was reapplied from `supabase/schema.sql` and the ingest (`npm run supabase:ingest`) has populated the cloud database: 9 cities, 2,830 stops, 101 routes, 6,215 route_stops. The ingestion script now lives at `scripts/ingest-dataset-to-supabase.mjs` and auto-loads `.env` / `.env.local`.
- `lib/data/city-data.ts` accepts `CITY_DATA_DIRS` so tests or custom scripts can point at alternate dataset roots.
- When running the dev server locally, set a writable cache (e.g. `XDG_CACHE_HOME=$PWD/.cache npm run dev`) so Next.js can download the SWC binary; the app will then read from Supabase with JSON as fallback.
- `npm run dev` now routes through `scripts/dev-server.cjs`, which forces Babel mode, sets up a local cache, and disables telemetry so it works smoothly in Gitpod.

## Tests & Tooling
- `npm run test:unit` executes the new `tests/unit/city-data.test.ts`, verifying that incomplete city folders are ignored and multiple data roots are merged correctly.
- Locale gaps in `components/public/stops-overview.tsx` have been filled, so `npx tsc --noEmit` now runs clean.

## CSV-Derived Cities
- Ipoh, Melaka, and Seremban are currently generated from CSV scaffolding via `tools/generate_missing_city_json.py`. Inbound legs are auto-reversed and route names rely on schedule titles—treat them as provisional.
- Once the mobile APIs for these cities are confirmed (likely `/bus/app/<city_slug>/poi/v2`), replace the generated data with true extracts and re-run the Supabase ingest.

## Pending Follow-ups
1. Re-run `npm run supabase:ingest` after any dataset edits so Supabase stays in sync.
2. Investigate official endpoints for Ipoh/Melaka/Seremban to replace the CSV heuristics.

These notes should make it easier to resume tomorrow without re-reading the entire codebase. Feel free to extend this file as new context accumulates.
