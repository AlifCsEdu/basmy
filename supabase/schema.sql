-- Supabase schema for Bas.my
-- Enable extensions
create extension if not exists "uuid-ossp";

-- Cities
create table if not exists public.cities (
  id serial primary key,
  slug text not null unique,
  name text not null
);

-- Stops (numeric id as primary key, keep original dataset string in stop_code)
create table if not exists public.stops (
  id integer primary key,
  stop_code text not null unique,
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  city_slug text not null references public.cities(slug) on delete cascade,
  routes text[] default '{}'
);
create index if not exists stops_city_idx on public.stops(city_slug);
create index if not exists stops_city_name_idx on public.stops(city_slug, name);

-- Routes
create table if not exists public.routes (
  route_id text primary key,
  route_code text not null,
  name text not null,
  city_slug text not null references public.cities(slug) on delete cascade
);
create index if not exists routes_city_idx on public.routes(city_slug);
create index if not exists routes_code_city_idx on public.routes(route_code, city_slug);

-- Route stops (sequence per direction)
create table if not exists public.route_stops (
  route_id text not null references public.routes(route_id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  sequence integer not null,
  stop_id integer not null references public.stops(id) on delete restrict,
  stop_code text not null,
  stop_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  primary key(route_id, direction, sequence)
);
create index if not exists route_stops_route_idx on public.route_stops(route_id);
create index if not exists route_stops_stop_idx on public.route_stops(stop_id);
create index if not exists route_stops_stop_code_idx on public.route_stops(stop_code);

-- Schedules
create table if not exists public.schedules (
  id bigserial primary key,
  city_id integer not null references public.cities(id) on delete cascade,
  route_code text not null,
  route_name text not null,
  day_description text not null,
  paired_type text,
  direction_name text not null,
  departure_time text not null,
  all_times text,
  schedule_image text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists schedules_city_idx on public.schedules(city_id);
create index if not exists schedules_route_code_idx on public.schedules(route_code);
create index if not exists schedules_direction_idx on public.schedules(direction_name);

-- RPC: route summaries for a city
create or replace function public.route_summaries_by_city(p_city_slug text)
returns table (
  route_id text,
  route_code text,
  name text,
  directions text[],
  stopCountInbound int,
  stopCountOutbound int
) language sql stable as $$
  select r.route_id,
         r.route_code,
         r.name,
         array_agg(distinct rs.direction) as directions,
         coalesce(max(case when rs.direction = 'inbound' then rs.sequence end), 0) as stopCountInbound,
         coalesce(max(case when rs.direction = 'outbound' then rs.sequence end), 0) as stopCountOutbound
  from public.routes r
  left join public.route_stops rs on rs.route_id = r.route_id
  where r.city_slug = p_city_slug
  group by r.route_id, r.route_code, r.name
  order by r.route_code asc
$$;

-- RPC: nearby stops by haversine distance (meters)
create or replace function public.nearby_stops(p_city_slug text, p_lat double precision, p_lon double precision, p_limit int default 8)
returns table (
  stop jsonb,
  distance double precision
) language sql stable as $$
  with base as (
    select s.*, (
      2 * 6371000 * asin(
        sqrt(
          sin(radians((s.latitude - p_lat) / 2))^2 +
          cos(radians(p_lat)) * cos(radians(s.latitude)) * sin(radians((s.longitude - p_lon) / 2))^2
        )
      )
    ) as dist
    from public.stops s
    where s.city_slug = p_city_slug
  )
  select to_jsonb(b.*) - 'dist' as stop, b.dist as distance
  from base b
  order by b.dist asc
  limit p_limit
$$;

-- Basic RLS (adjust as needed)
alter table public.cities enable row level security;
alter table public.stops enable row level security;
alter table public.routes enable row level security;
alter table public.route_stops enable row level security;
alter table public.schedules enable row level security;

create policy if not exists select_public_cities on public.cities for select using (true);
create policy if not exists select_public_stops on public.stops for select using (true);
create policy if not exists select_public_routes on public.routes for select using (true);
create policy if not exists select_public_route_stops on public.route_stops for select using (true);
create policy if not exists select_public_schedules on public.schedules for select using (true);
