import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'
import {
  getRoutesServingStop as getDatasetRoutesServingStop,
  listDatasetCities,
  loadStops,
  type DatasetCity,
  type DatasetStop,
} from '@/lib/data/city-data'
import type { RouteRecord, RouteStopRecord, StopRecord } from '@/lib/serializers'

type SupabaseStopRow = {
  id?: number
  stop_code: string
  city_slug: string
  name: string
  latitude: number
  longitude: number
  routes?: string[] | null
}

type SupabaseRouteStopRow = {
  route_id: string
  stop_id: number
  direction: string
  sequence: number
  stop_name: string | null
  latitude: number | null
  longitude: number | null
  routes: { route_code: string | null; name: string | null; city_slug: string } | null
}

function toNumericId(value: string | number | null | undefined) {
  if (typeof value === 'number') return value
  if (typeof value === 'string') {
    const digits = value.replace(/\D+/g, '')
    if (!digits) return Number.NaN
    return Number(digits)
  }
  return Number.NaN
}

function mapDirectionId(direction: string | null | undefined) {
  if (!direction) return 1
  const lower = direction.toLowerCase()
  if (lower === 'outbound' || lower === 'clockwise') return 2
  return 1
}

function normalizeSupabaseStop(row: SupabaseStopRow, cityId: number): StopRecord {
  const numericId = row.id ?? toNumericId(row.stop_code)
  return {
    id: Number.isFinite(numericId) ? numericId : 0,
    cityId,
    code: row.stop_code ?? null,
    name: row.name,
    latitude: row.latitude,
    longitude: row.longitude,
    location: null,
    servingRoutes: row.routes ?? [],
    facilities: [],
    active: true,
    createdAt: null,
    updatedAt: null,
  }
}

function datasetStopToRecord(stop: DatasetStop, cityId: number): StopRecord {
  const numericId = toNumericId(stop.stop_id)
  return {
    id: Number.isFinite(numericId) ? numericId : 0,
    cityId,
    code: stop.stop_id,
    name: stop.name,
    latitude: stop.latitude,
    longitude: stop.longitude,
    location: null,
    servingRoutes: stop.routes ?? [],
    facilities: [],
    active: true,
    createdAt: null,
    updatedAt: null,
  }
}

async function getCityById(cityId: number): Promise<DatasetCity | null> {
  if (cityId == null) return null

  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa.from('cities').select('id,slug,name').eq('id', cityId).maybeSingle()
        if (error) throw error
        if (data) return data as DatasetCity
      } catch (error) {
        console.warn(`[db/stop] Supabase getCityById(${cityId}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetCities = await listDatasetCities()
  return datasetCities.find((city) => city.id === cityId) ?? null
}

async function getCityBySlug(slug: string): Promise<DatasetCity | null> {
  if (!slug) return null

  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa.from('cities').select('id,slug,name').eq('slug', slug).maybeSingle()
        if (error) throw error
        if (data) return data as DatasetCity
      } catch (error) {
        console.warn(`[db/stop] Supabase getCityBySlug(${slug}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetCities = await listDatasetCities()
  return datasetCities.find((city) => city.slug === slug) ?? null
}

function buildRouteRecord(cityId: number, routeRow: SupabaseRouteStopRow): RouteRecord {
  const code = routeRow.routes?.route_code ?? routeRow.route_id
  return {
    id: routeRow.route_id,
    cityId,
    code,
    name: routeRow.routes?.name ?? code,
    directionId: mapDirectionId(routeRow.direction),
    directionName: routeRow.direction ?? '',
    originStop: null,
    destinationStop: null,
    stopCount: null,
    distanceMeters: null,
    geometry: null,
    color: null,
    active: true,
    createdAt: null,
    updatedAt: null,
  }
}

function buildRouteStopRecord(
  stop: StopRecord,
  routeRow: SupabaseRouteStopRow,
  route: RouteRecord
): RouteStopRecord {
  return {
    id: `${routeRow.route_id}:${routeRow.direction}:${routeRow.sequence}`,
    routeId: routeRow.route_id,
    stopId: stop.id,
    sequence: routeRow.sequence,
    travelTimeToNext: null,
    createdAt: null,
    stop,
    route,
  }
}

function buildRouteStopRecordFromDataset(
  stop: StopRecord,
  routeId: string,
  direction: string,
  sequence: number,
  routeName: string,
  cityId: number
): RouteStopRecord {
  const route: RouteRecord = {
    id: routeId,
    cityId,
    code: routeId,
    name: routeName,
    directionId: mapDirectionId(direction),
    directionName: direction,
    originStop: null,
    destinationStop: null,
    stopCount: null,
    distanceMeters: null,
    geometry: null,
    color: null,
    active: true,
    createdAt: null,
    updatedAt: null,
  }

  return {
    id: `${routeId}:${direction}:${sequence}`,
    routeId,
    stopId: stop.id,
    sequence,
    travelTimeToNext: null,
    createdAt: null,
    stop,
    route,
  }
}

export async function getStopsForCity(cityId: number, search?: string): Promise<StopRecord[]> {
  const city = await getCityById(cityId)
  if (!city) return []

  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        let query = supa
          .from('stops')
          .select('id,stop_code,city_slug,name,latitude,longitude,routes')
          .eq('city_slug', city.slug)
          .order('name', { ascending: true })

        if (search) {
          query = query.ilike('name', `%${search}%`)
        }

        const { data, error } = await query
        if (error) throw error
        if (data?.length) {
          const stops = data as SupabaseStopRow[]
          return stops.map((row) => normalizeSupabaseStop(row, city.id))
        }
      } catch (error) {
        console.warn(`[db/stop] Supabase getStopsForCity(${cityId}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetStops = await loadStops(city.slug)
  const filtered = !search
    ? datasetStops
    : datasetStops.filter((stop) => {
        const term = search.toLowerCase()
        return stop.name.toLowerCase().includes(term) || stop.stop_id.toLowerCase().includes(term)
      })
  return filtered.map((stop) => datasetStopToRecord(stop, city.id))
}

export async function getStopsForCitySlug(slug: string, search?: string): Promise<DatasetStop[]> {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        let query = supa
          .from('stops')
          .select('stop_code,city_slug,name,latitude,longitude,routes')
          .eq('city_slug', slug)
          .order('name', { ascending: true })

        if (search) {
          query = query.ilike('name', `%${search}%`)
        }

        const { data, error } = await query
        if (error) throw error
        if (data?.length) {
          return (data as SupabaseStopRow[]).map((row) => ({
            stop_id: row.stop_code,
            name: row.name,
            latitude: row.latitude,
            longitude: row.longitude,
            routes: row.routes ?? undefined,
          }))
        }
      } catch (error) {
        console.warn(`[db/stop] Supabase getStopsForCitySlug(${slug}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetStops = await loadStops(slug)
  if (!search) return datasetStops
  const term = search.toLowerCase()
  return datasetStops.filter((stop) => stop.name.toLowerCase().includes(term) || stop.stop_id.toLowerCase().includes(term))
}

export async function getStopBySlugAndId(slug: string, stopId: string) {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('stops')
          .select('stop_code,city_slug,name,latitude,longitude,routes')
          .eq('city_slug', slug)
          .eq('stop_code', stopId)
          .maybeSingle()

        if (error) throw error
        if (data) {
          const row = data as SupabaseStopRow
          return {
            stop_id: row.stop_code,
            name: row.name,
            latitude: row.latitude,
            longitude: row.longitude,
            routes: row.routes ?? undefined,
          }
        }
      } catch (error) {
        console.warn(`[db/stop] Supabase getStopBySlugAndId(${slug}, ${stopId}) failed, falling back to dataset`, error)
      }
    }
  }

  const stops = await loadStops(slug)
  return stops.find((stop) => stop.stop_id === stopId)
}

export async function getStopWithDetails(cityId: number, stopNumericId: number) {
  const city = await getCityById(cityId)
  if (!city) return null

  const supaStop = await fetchSupabaseStop(city.slug, stopNumericId)
  if (supaStop) return supaStop

  return fetchDatasetStop(city, stopNumericId)
}

export async function getStopWithDetailsById(stopNumericId: number) {
  const supa = isSupabaseEnabled() ? getSupabase() : null
  if (supa) {
    try {
      const { data, error } = await supa
        .from('stops')
        .select('id,stop_code,city_slug,name,latitude,longitude,routes')
        .eq('id', stopNumericId)
        .maybeSingle()

      if (error) throw error
      if (data) {
        const row = data as SupabaseStopRow
        const city = await getCityBySlug(row.city_slug)
        if (!city) return null
        return await buildSupabaseStopDetails(city, row)
      }
    } catch (error) {
      console.warn(`[db/stop] Supabase getStopWithDetailsById(${stopNumericId}) failed, falling back to dataset`, error)
    }
  }

  const datasetCities = await listDatasetCities()
  for (const city of datasetCities) {
    const stop = await fetchDatasetStop(city, stopNumericId)
    if (stop) return stop
  }
  return null
}

export async function getOtherStopsInCity(cityId: number, excludeStopId: number, limit = 10) {
  const city = await getCityById(cityId)
  if (!city) return []

  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('stops')
          .select('id,stop_code,city_slug,name,latitude,longitude,routes')
          .eq('city_slug', city.slug)
          .neq('id', excludeStopId)
          .order('name', { ascending: true })
          .limit(limit)

        if (error) throw error
        if (data?.length) {
          return (data as SupabaseStopRow[]).map((row) => normalizeSupabaseStop(row, city.id))
        }
      } catch (error) {
        console.warn(`[db/stop] Supabase getOtherStopsInCity(${cityId}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetStops = await loadStops(city.slug)
  return datasetStops
    .filter((stop) => toNumericId(stop.stop_id) !== excludeStopId)
    .slice(0, limit)
    .map((stop) => datasetStopToRecord(stop, city.id))
}

export async function getFeaturedStops(limit = 24) {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('stops')
          .select('stop_code,city_slug,name,latitude,longitude,routes')
          .limit(limit)

        if (error) throw error
        if (data?.length) {
          return (data as SupabaseStopRow[]).map((row) => ({
            stop_id: row.stop_code,
            name: row.name,
            latitude: row.latitude,
            longitude: row.longitude,
            routes: row.routes ?? undefined,
          }))
        }
      } catch (error) {
        console.warn('[db/stop] Supabase getFeaturedStops failed, falling back to dataset', error)
      }
    }
  }

  return (await loadStops('kotasetar')).slice(0, limit)
}

export type FeaturedStopRecord = Awaited<ReturnType<typeof getFeaturedStops>>[number]

async function fetchSupabaseStop(slug: string, stopNumericId: number) {
  if (!isSupabaseEnabled()) return null
  const supa = getSupabase()
  if (!supa) return null

  try {
    const { data, error } = await supa
      .from('stops')
      .select('id,stop_code,city_slug,name,latitude,longitude,routes')
      .eq('city_slug', slug)
      .eq('id', stopNumericId)
      .maybeSingle()

    if (error) throw error
    if (!data) return null

    const row = data as SupabaseStopRow
    const city = await getCityBySlug(row.city_slug)
    if (!city) return null

    return await buildSupabaseStopDetails(city, row)
  } catch (error) {
    console.warn(`[db/stop] Supabase fetch stop (${slug}, ${stopNumericId}) failed, falling back to dataset`, error)
    return null
  }
}

async function buildSupabaseStopDetails(city: DatasetCity, row: SupabaseStopRow) {
  const supa = getSupabase()
  if (!supa) return null

  const stopRecord = normalizeSupabaseStop(row, city.id)

  try {
    const { data, error } = await supa
      .from('route_stops')
      .select('route_id,stop_id,direction,sequence,stop_name,latitude,longitude,routes!inner(route_code,name,city_slug)')
      .eq('stop_id', stopRecord.id)
      .eq('routes.city_slug', city.slug)
      .order('direction', { ascending: true })
      .order('sequence', { ascending: true })

    if (error) throw error

    const rows = (data ?? []) as SupabaseRouteStopRow[]
    const routeStops = rows.map((routeRow) => {
      const route = buildRouteRecord(city.id, routeRow)
      return buildRouteStopRecord(stopRecord, routeRow, route)
    })

    const uniqueCodes = new Set<string>()
    for (const routeRow of rows) {
      const code = routeRow.routes?.route_code ?? routeRow.route_id
      if (code) uniqueCodes.add(code)
    }

    return {
      ...stopRecord,
      servingRoutes: Array.from(uniqueCodes),
      routeStops,
    }
  } catch (error) {
    console.warn(`[db/stop] Supabase route stops for ${stopRecord.id} failed`, error)
    return {
      ...stopRecord,
      routeStops: [] as RouteStopRecord[],
    }
  }
}

async function fetchDatasetStop(city: DatasetCity, stopNumericId: number) {
  const stops = await loadStops(city.slug)
  const stop = stops.find((entry) => toNumericId(entry.stop_id) === stopNumericId)
  if (!stop) return null

  const stopRecord = datasetStopToRecord(stop, city.id)
  const routes = await getDatasetRoutesServingStop(city.slug, stopNumericId)

  const routeStops = routes.flatMap((routeMeta) => {
    const routeId = routeMeta.route_id ?? routeMeta.route_code
    const routeName = routeMeta.name ?? routeMeta.route_code
    return routeMeta.sequences.map((sequence) =>
      buildRouteStopRecordFromDataset(
        stopRecord,
        routeId,
        sequence.direction,
        sequence.sequence,
        routeName,
        city.id
      )
    )
  })

  const servingRoutes = routes.map((route) => route.route_code)

  return {
    ...stopRecord,
    servingRoutes,
    routeStops,
  }
}
