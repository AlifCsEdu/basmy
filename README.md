# Bas.my Journey Planner

Bas.my is a transit explorer for Malaysian city buses. The site ships with a dataset-based fallback (from reverse engineered mobile APIs) and can optionally sync to Supabase for collaborative editing.

## Stack

- Next.js 15 app router (React 19, Turbopack dev server)
- TypeScript + Tailwind CSS 4
- Supabase (Postgres) for live data and admin CRUD
- Playwright for end-to-end smoke tests

## Quick Start

```bash
# install dependencies
npm install

# copy environment template
cp env.local.example .env.local

# run the development server
npm run dev
```

Visit `http://localhost:3000` for the public site. The admin area lives at `http://localhost:3000/admin` (see the environment variables section for credentials).

## Environment Variables

| Variable | Description |
|---------|-------------|
| `DATABASE_URL` | Postgres connection string (required when Supabase mode is enabled). |
| `DIRECT_URL` | Optional Postgres direct connection URL for Prisma-compatible tooling. |
| `JWT_SECRET` | Secret used to sign admin JWT cookies. |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_ANON_KEY` | Public/anon key for read-only client access. |
| `SUPABASE_SERVICE_ROLE_KEY` | Service key used by ingestion scripts and admin APIs. |
| `ADMIN_EMAIL` | Admin login email (dataset fallback only). |
| `ADMIN_PASSWORD_HASH` | Bcrypt hash for the admin password (dataset fallback only). |

> When running purely from the bundled datasets you can leave the Supabase values empty. When Supabase variables are present the app prefers cloud data and the admin UI becomes fully writable.

## Data Sources

- `city_data(new)/` contains the latest JSON exports for Kota Bharu, Kuala Terengganu, Kota Setar, Kangar, Kuching, plus CSV scaffolding for additional cities.
- `lib/data/city-data.ts` now resolves data from `city_data(new)` first and falls back to the legacy folder if necessary. Directories without both `routes.json` and `stops.json` are ignored automatically.
- At runtime the API routes attempt Supabase first (`lib/data/supabase-data.ts`) and fall back to the JSON bundle if Supabase is unavailable.

## Syncing to Supabase

1. Create a new Supabase project and run the SQL in `supabase/schema.sql`.
2. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`.
3. Ingest the dataset:

   ```bash
   # imports JSON from city_data(new) into Supabase
   npm run supabase:ingest
   ```

   The script skips rows that lack numeric stop IDs and re-seeds `stops`, `routes`, and `route_stops`.

4. Start the app – it will automatically read from Supabase.

For Windows users, `scripts/Seed-Supabase.ps1` offers the same functionality with PowerShell.

## Development Workflow

- `npm run dev` – start the app with Turbopack.
- `npm run build` / `npm run start` – production build and serve.
- `npm run supabase:ingest` – push dataset JSON into Supabase.
- `npm run import-data` – placeholder CSV importer (requires real CSV files).
- `npm run test:e2e` – run Playwright smoke tests (expects the dev server on port 3000).

## Admin Panel

- Available at `/admin`.
- Protected by JWT cookie + middleware.
- When Supabase is disabled the admin tables are read-only fallbacks.
- Configure credentials with `ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH`, or rely on Supabase auth once available.

## Project Structure Highlights

| Path | Purpose |
|------|---------|
| `app/` | App router routes (public + admin). |
| `components/public/` | Marketing site and journey planner UI. |
| `components/admin/` | Admin dashboards and managers (client components). |
| `lib/data/` | Dataset + Supabase data loaders. |
| `scripts/ingest-dataset-to-supabase.ts` | Dataset → Supabase importer. |
| `supabase/schema.sql` | Canonical database schema and helper RPCs. |

## Troubleshooting

- **Dropdowns stuck / no stops** – ensure the dataset JSON exists under `city_data(new)/<slug>/stops.json`.
- **Supabase ingestion errors** – confirm `SUPABASE_SERVICE_ROLE_KEY` and the schema have been applied. The script will warn when a city has no valid stop IDs.
- **Admin logout returns JSON** – not anymore; the API now redirects back to `/admin/login`.

Enjoy building! If you add new cities, drop the `routes.json` and `stops.json` files into `city_data(new)/<slug>/` and the app will pick them up automatically. For Supabase mode, rerun the ingest script after adding new data.
