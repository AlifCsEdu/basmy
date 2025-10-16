import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'
import { listDatasetCities, loadRoutes, type DatasetRoute } from '@/lib/data/city-data'
import { supaGetRouteDetail } from '@/lib/data/supabase-data'
import { deriveNumericStopId } from '@/lib/utils/stop-id'

function toRouteRecord(row: any, cityId: number) {
  return {
    id: row.route_id as string,
    cityId,
    code: (row.route_code ?? row.route_id) as string,
    name: (row.name ?? row.route_code ?? row.route_id) as string,
    directionId: 1,
    directionName: '',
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

export async function getRoutesForCity(cityId: number) {
  // Resolve slug
  let slug: string | null = null
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa.from('cities').select('slug').eq('id', cityId).maybeSingle()
        if (error) throw error
        slug = (data as any)?.slug ?? null
      } catch {}
    }
  }
  if (!slug) {
    const cities = await listDatasetCities()
    slug = cities.find((c) => c.id === cityId)?.slug ?? null
  }
  if (!slug) return []

  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('routes')
          .select('route_id,route_code,name,city_slug')
          .eq('city_slug', slug)
          .order('route_code', { ascending: true })
        if (error) throw error
        const rows = (data ?? []) as any[]
        return rows.map((r) => toRouteRecord(r, cityId))
      } catch (error) {
        console.warn('[db/route] Supabase getRoutesForCity failed, falling back to dataset', error)
      }
    }
  }

  // Dataset fallback
  const routes = await loadRoutes(slug)
  return routes.map((r: DatasetRoute) => ({
    id: r.route_id,
    cityId,
    code: r.route_code,
    name: r.name,
    directionId: 1,
    directionName: '',
    originStop: null,
    destinationStop: null,
    stopCount: r.stops.length,
    distanceMeters: null,
    geometry: null,
    color: null,
    active: true,
    createdAt: null,
    updatedAt: null,
  }))
}

export async function getRoutesByCodeWithDetails(cityId: number, routeCode: string) {
  // Resolve slug
  let slug: string | null = null
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa.from('cities').select('slug').eq('id', cityId).maybeSingle()
        if (error) throw error
        slug = (data as any)?.slug ?? null
      } catch {}
    }
  }
  if (!slug) {
    const cities = await listDatasetCities()
    slug = cities.find((c) => c.id === cityId)?.slug ?? null
  }
  if (!slug) return []

  // Try Supabase route detail
  if (isSupabaseEnabled()) {
    try {
      const detail = await supaGetRouteDetail(slug, routeCode)
      if (detail) {
        const build = async (direction: 'inbound' | 'outbound') => {
          const dirStops = detail[direction]
          const route = {
            id: detail.route_id,
            cityId,
            code: detail.route_code,
            name: detail.name,
            directionId: direction === 'outbound' ? 2 : 1,
            directionName: direction,
            originStop: dirStops[0]?.name ?? '',
            destinationStop: dirStops[dirStops.length - 1]?.name ?? '',
            stopCount: dirStops.length,
            distanceMeters: null,
            geometry: null,
            color: null,
            active: true,
            createdAt: null,
            updatedAt: null,
          }
          const routeStops = dirStops.map((s: any) => ({
            id: `${detail.route_id}:${direction}:${s.sequence}`,
            routeId: detail.route_id,
            stopId: s.stopId,
            sequence: s.sequence,
            travelTimeToNext: null,
            createdAt: null,
            stop: {
              id: s.stopId,
              cityId,
              code: null,
              name: s.name,
              latitude: s.latitude,
              longitude: s.longitude,
              location: null,
              servingRoutes: [],
              facilities: [],
              active: true,
              createdAt: null,
              updatedAt: null,
            },
            route: route as any,
          }))

          return { ...route, routeStops, schedules: [] as any[] }
        }

        const results = [] as any[]
        if (detail.inbound.length) results.push(await build('inbound'))
        if (detail.outbound.length) results.push(await build('outbound'))
        return results
      }
    } catch (error) {
      console.warn('[db/route] Supabase getRoutesByCodeWithDetails failed, falling back to dataset', error)
    }
  }

  // Dataset fallback
  const routes = await loadRoutes(slug)
  const match = routes.find((r) => r.route_code.toLowerCase() === routeCode.toLowerCase())
  if (!match) return []
  const buildDs = (direction: 'inbound' | 'outbound') => {
    const seq = match.stops.filter((s) => s.direction === direction).sort((a, b) => a.sequence - b.sequence)
    const route = {
      id: match.route_id,
      cityId,
      code: match.route_code,
      name: match.name,
      directionId: direction === 'outbound' ? 2 : 1,
      directionName: direction,
      originStop: seq[0]?.stop_name ?? '',
      destinationStop: seq[seq.length - 1]?.stop_name ?? '',
      stopCount: seq.length,
      distanceMeters: null,
      geometry: null,
      color: null,
      active: true,
      createdAt: null,
      updatedAt: null,
    }
    const routeStops = seq.map((s: any) => {
      const stopNumericId = deriveNumericStopId(s.stop_id)
      return {
        id: `${match.route_id}:${direction}:${s.sequence}`,
        routeId: match.route_id,
        stopId: stopNumericId,
        sequence: s.sequence,
        travelTimeToNext: null,
        createdAt: null,
        stop: {
          id: stopNumericId,
          cityId,
          code: null,
          name: s.stop_name,
          latitude: s.latitude,
          longitude: s.longitude,
          location: null,
          servingRoutes: [],
          facilities: [],
          active: true,
          createdAt: null,
          updatedAt: null,
        },
        route: route as any,
      }
    })
    return { ...route, routeStops, schedules: [] as any[] }
  }
  const res = [] as any[]
  const inbound = buildDs('inbound')
  const outbound = buildDs('outbound')
  if (inbound.stopCount) res.push(inbound)
  if (outbound.stopCount) res.push(outbound)
  return res
}
