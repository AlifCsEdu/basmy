# Agent Notes

These notes capture the current state of the Bas.my project so future sessions can jump in quickly.

## Data & Supabase
- `city_data(new)/` contains the canonical JSON bundles. The legacy `city_data/` is now treated as backup; both remain in the repo for reference.
- `lib/data/fetchers.ts` consolidates all dataset lookups. Supabase is the preferred source whenever `SUPABASE_URL`/`SUPABASE_ANON_KEY` are present; JSON is used as a fallback.
- Run `npm run supabase:ingest` after modifying any JSON under `city_data(new)/` to push updates into Supabase. This script requires `SUPABASE_SERVICE_ROLE_KEY`.
- `lib/data/city-data.ts` accepts `CITY_DATA_DIRS` so tests or custom scripts can point at alternate dataset roots.

## Tests & Tooling
- `npm run test:unit` executes the new `tests/unit/city-data.test.ts`, verifying that incomplete city folders are ignored and multiple data roots are merged correctly.
- Existing type errors (`components/public/stops-overview.tsx`) pre-date the latest work; keep them in mind when running `tsc`.

## CSV-Derived Cities
- Ipoh, Melaka, and Seremban are currently generated from CSV scaffolding via `tools/generate_missing_city_json.py`. Inbound legs are auto-reversed and route names rely on schedule titles—treat them as provisional.
- Once the mobile APIs for these cities are confirmed (likely `/bus/app/<city_slug>/poi/v2`), replace the generated data with true extracts and re-run the Supabase ingest.

## Pending Follow-ups
1. Finish wiring Supabase ingestion and confirm the app loads purely from the database with JSON only as fallback.
2. Resolve the `stops-overview` locale typings so `tsc --noEmit` passes.
3. Investigate official endpoints for Ipoh/Melaka/Seremban to replace the CSV heuristics.

These notes should make it easier to resume tomorrow without re-reading the entire codebase. Feel free to extend this file as new context accumulates.
