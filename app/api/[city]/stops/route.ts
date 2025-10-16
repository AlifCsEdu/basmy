import { errorJson, successJson } from '@/lib/api/response'
import { listDatasetCities, loadStops, type DatasetCity, type DatasetStop } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaListCities, supaLoadStops } from '@/lib/data/supabase-data'
import { deriveNumericStopId, cleanStopCode } from '@/lib/utils/stop-id'


type NormalizedStop = {
  id: number
  name: string
  code: string | null
  latitude: number | null
  longitude: number | null
  routes: string[]
}


interface Params {
  city: string
}

type RouteContext = { params: Promise<Params> }

export async function GET(request: Request, { params }: RouteContext) {
  const { city } = await params
  let cities: DatasetCity[] = []

  if (isSupabaseEnabled()) {
    try {
      cities = await supaListCities()
    } catch (error) {
      console.warn('[api/stops] Supabase city lookup failed; using dataset', error)
      cities = []
    }
  }

  if (!cities.length) {
    cities = await listDatasetCities()
  }

  const found = cities.find((c) => c.slug === city)
  if (!found) return errorJson('City not found', 404)

  const { searchParams } = new URL(request.url)
  const search = (searchParams.get('search') ?? '').trim().toLowerCase()

  let dsStops: DatasetStop[] = []
  let source: 'supabase' | 'dataset' = 'dataset'
  if (isSupabaseEnabled()) {
    try {
      dsStops = await supaLoadStops(city)
      if (dsStops.length) {
        source = 'supabase'
      }
    } catch (error) {
      console.warn(`[api/stops] Supabase stops load failed for ${city}; using dataset`, error)
      dsStops = []
    }
  }

  if (!dsStops.length) {
    dsStops = await loadStops(city)
    source = 'dataset'
  }

  const filtered = search
    ? dsStops.filter((s) => s.name.toLowerCase().includes(search) || s.stop_id.toLowerCase().includes(search))
    : dsStops

  const stops = filtered.reduce<NormalizedStop[]>((acc, s) => {
    const numericId = deriveNumericStopId(s.stop_id)
    if (!Number.isFinite(numericId)) return acc
    acc.push({
      id: numericId,
      name: s.name,
      code: cleanStopCode(typeof s.stop_id === 'string' ? s.stop_id : null),
      latitude: typeof s.latitude === 'number' ? s.latitude : null,
      longitude: typeof s.longitude === 'number' ? s.longitude : null,
      routes: Array.isArray(s.routes) ? s.routes : [],
    })
    return acc
  }, [])

  return successJson({
    source,
    city: { id: found.id, slug: found.slug, name: found.name },
    stops,
  })
}
