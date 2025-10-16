# Agent Notes

These notes capture the current state of the Bas.my project so future sessions can jump in quickly.

## Data & Supabase
- `city_data(new)/` contains the canonical JSON bundles. The legacy `city_data/` is now treated as backup; both remain in the repo for reference.
- `lib/data/fetchers.ts` consolidates all dataset lookups. Supabase is the preferred source whenever `SUPABASE_URL`/`SUPABASE_ANON_KEY` are present; JSON is used as a fallback.
- Supabase schema was reapplied from `supabase/schema.sql` and the ingest (`npm run supabase:ingest`) has populated the cloud database: 9 cities, 2,830 stops, 101 routes, 6,215 route_stops. The ingestion script now lives at `scripts/ingest-dataset-to-supabase.mjs`, auto-loads `.env` / `.env.local`, wipes per-city data before reimporting, and warns about stops lacking numeric IDs or coordinates.
- `lib/data/city-data.ts` accepts `CITY_DATA_DIRS` so tests or custom scripts can point at alternate dataset roots.
- `lib/utils/stop-id.ts` centralises numeric-ID derivation and public stop-code cleaning—UI layers now surface friendly IDs without `GTFS:` prefixes, and every fetcher uses the same hash fallback for stops lacking digits.
- `loadSchedules`/`getStopDepartures` in `lib/data/city-data.ts` parse the GTFS-style `schedules.json` bundles and surface per-stop departure estimates (next departures, day offsets) for any city with schedule data.
- When running the dev server locally, set a writable cache (e.g. `XDG_CACHE_HOME=$PWD/.cache npm run dev`) so Next.js can download the SWC binary; the app will then read from Supabase with JSON as fallback.
- `npm run dev` routes through `scripts/dev-server.cjs`, which forces Babel mode, sets up a local cache, hydrates `.env` automatically, and disables telemetry so it works smoothly in constrained sandboxes.

## City Context & Navigation
- A new client-side provider (`lib/context/city-context.tsx`) fetches and caches the city list, persists the active city in `localStorage`, and exposes `useCity()` for any client component.
- `components/public/city-switcher.tsx` renders a shared dropdown (used in the site header and planner form) so changing the city updates the entire page—no more inline city select inside the planner.
- Home panels (`StopsOverview`, planner container) subscribe to the context, so switching cities refreshes featured stops, combobox options, metrics, and the sticky map automatically.

## Tests & Tooling
- `npm run test:e2e` executes Playwright across five projects (`chromium`, `firefox`, `webkit`, `mobile-chrome`, `mobile-safari`). WebKit runs need the Playwright OS deps (`npx playwright install-deps webkit`) on a fresh VM. The suite exercises the journey planner search, filters, favorites, sticky map, and mobile breakpoints.
- `npm run test:unit` executes `tests/unit/city-data.test.ts`, verifying that incomplete city folders are ignored and multiple data roots are merged correctly.
- Locale gaps in `components/public/stops-overview.tsx` have been filled, so `npx tsc --noEmit` now runs clean.

## Journey Planner
- Planner shell is split-view: the left column hosts search, recent history, filter chips, and results, while the right column is a sticky map that animates the selected itinerary with colour-coded segments and dashed walking links (`StickyMap.tsx` + `mini-route-map.tsx`). The search form now stretches across the column and assumes the global city context, freeing up space for larger origin/destination comboboxes.
- Stop inputs have inline combobox search with keyboard support and per-field clear buttons, backed by city stop data. Recent plans persist under `basmy:planner:recent:v2` and can be replayed or removed inline.
- Result cards enrich API responses with heuristic fares (MYR), service frequency, service span, and walking metrics so cards feel comparable to Google Maps/Moovit. Walking connectors are computed with `computeWalkingLeg` for transfer plans.
- Filter chips provide quick views (“≤1 transfer”, “short walk”), and sort toggles let users prioritise fastest, fewest stops, or fewest transfers. Zero-state panels surface guidance when filters hide all plans.
- Users can favorite any plan; favorites persist in `localStorage` under `basmy:planner:favorites:v1`, sync their metadata, and are surfaced in a dedicated tab with restore + manage actions.
- Saved itineraries restore their full map context, including animated stop markers, segment metadata, and quick-copy details.
- Stop pages now merge `getStopDepartures`, showing live estimates for the next departures (with day offsets when rolling past midnight); nearby stop tiles also reuse cleaned public codes.

## CSV-Derived Cities
- Ipoh, Melaka, and Seremban are currently generated from CSV scaffolding via `tools/generate_missing_city_json.py`. Inbound legs are auto-reversed and route names rely on schedule titles—treat them as provisional.
- Once the mobile APIs for these cities are confirmed (likely `/bus/app/<city_slug>/poi/v2`), replace the generated data with true extracts and re-run the Supabase ingest.

## Pending Follow-ups
1. Replace heuristic fare/frequency/service-span estimates in the planner once official schedule and fare data is sourced (bas.my references, GTFS bundles, or Supabase tables).
2. Broaden automated coverage: add unit tests for favorites/filter utilities and expand Playwright scenarios for empty-result states, favorite persistence, and the city switcher flows.
3. Investigate official endpoints for Ipoh/Melaka/Seremban to replace the CSV heuristics, then re-run `npm run supabase:ingest` so Supabase stays in sync.
4. Periodically clear `basmy:planner:favorites:v1`/`basmy:planner:recent:v2` during manual QA to avoid stale data influencing snapshots.
5. Once Supabase holds official schedules, wire `fetchStopDepartures` to a Supabase-backed view and consider surfacing headways/frequency from real data instead of heuristics.

These notes should make it easier to resume tomorrow without re-reading the entire codebase. Feel free to extend this file as new context accumulates.

## Environment Notes
- Cloud Shell installations are ephemeral; run `sudo apt-get install -y nodejs npm` (or adopt a project-local tool like nvm/volta) whenever you need Node tooling after a fresh session.
