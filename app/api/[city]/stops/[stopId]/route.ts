import { errorJson, successJson } from '@/lib/api/response'
import { getStopByNumericId, getRoutesServingStop, findNearbyStops } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaGetStopByNumericId, supaGetRoutesServingStop, supaFindNearbyStops } from '@/lib/data/supabase-data'
import { fetchCities } from '@/lib/data/fetchers'
import { deriveNumericStopId, cleanStopCode } from '@/lib/utils/stop-id'

interface Params { city: string; stopId: string }

export async function GET(_request: Request, { params }: { params: Promise<Params> }) {
  const { city: citySlug, stopId } = await params
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === citySlug)
  if (!city) return errorJson('City not found', 404)

  const stopNumericId = Number.parseInt(stopId, 10)
  if (!Number.isFinite(stopNumericId) || stopNumericId <= 0) return errorJson('Invalid stop id', 400)

  const stop = isSupabaseEnabled()
    ? await supaGetStopByNumericId(citySlug, stopNumericId)
    : await getStopByNumericId(citySlug, stopNumericId)
  if (!stop) return errorJson('Stop not found', 404)

  const serving = isSupabaseEnabled()
    ? await supaGetRoutesServingStop(citySlug, stopNumericId)
    : await getRoutesServingStop(citySlug, stopNumericId)
  const nearby = isSupabaseEnabled()
    ? await supaFindNearbyStops(citySlug, stopNumericId, 8)
    : await findNearbyStops(citySlug, stopNumericId, 8)

  return successJson({
    city,
    stop: {
      id: stopNumericId,
      name: stop.name,
      code: null as string | null,
      latitude: stop.latitude,
      longitude: stop.longitude,
    },
    routes: serving.map((r) => ({
      code: r.route_code,
      name: r.name,
      directions: r.directions,
      // Provide first matching sequence for convenience
      sequence: r.sequences.sort((a, b) => a.sequence - b.sequence)[0]?.sequence ?? 1,
    })),
    // Nearby stops with distance meters
    nearbyStops: nearby.map(({ stop: s, distance }) => ({
      stop: {
        id: deriveNumericStopId(s.stop_id),
        name: s.name,
        code: cleanStopCode(s.stop_id),
        latitude: s.latitude,
        longitude: s.longitude,
      },
      distance,
    })),
    // Schedules placeholder: prepared for later ingestion
    schedules: [],
  })
}
