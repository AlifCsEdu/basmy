import { errorJson, successJson } from '@/lib/api/response'
import { listDatasetCities, listRouteSummaries } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaListCities, supaListRouteSummaries } from '@/lib/data/supabase-data'

interface Params {
  city: string
}

type RouteContext = { params: Promise<Params> }

export async function GET(_request: Request, { params }: RouteContext) {
  const { city } = await params
  const cities = isSupabaseEnabled() ? await supaListCities() : await listDatasetCities()
  const found = cities.find((c) => c.slug === city)
  if (!found) return errorJson('City not found', 404)

  const routes = isSupabaseEnabled() ? await supaListRouteSummaries(city) : await listRouteSummaries(city)
  return successJson({ city: found, routes })
}
