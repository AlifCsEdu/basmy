import { errorJson, successJson } from '@/lib/api/response'
import { listDatasetCities, getRouteDetail } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaGetRouteDetail } from '@/lib/data/supabase-data'

interface Params { city: string; routeCode: string }

export async function GET(_request: Request, { params }: { params: Promise<Params> }) {
  const { city: citySlug, routeCode } = await params
  const cities = await listDatasetCities()
  const city = cities.find((c) => c.slug === citySlug)
  if (!city) return errorJson('City not found', 404)

  const detail = isSupabaseEnabled()
    ? await supaGetRouteDetail(citySlug, routeCode)
    : await getRouteDetail(citySlug, routeCode)
  if (!detail) return errorJson('Route not found', 404)

  return successJson({ city, route: detail })
}
