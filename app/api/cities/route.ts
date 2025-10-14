import { successJson } from '@/lib/api/response'
import { listDatasetCities } from '@/lib/data/city-data'
import { isSupabaseEnabled } from '@/lib/supabase/client'
import { supaListCities } from '@/lib/data/supabase-data'

export async function GET() {
  let cities: { id: number; slug: string; name: string }[] = []
  let source: 'supabase' | 'dataset' = 'dataset'

  if (isSupabaseEnabled()) {
    try {
      cities = await supaListCities()
      if (cities.length) {
        source = 'supabase'
      }
    } catch (error) {
      console.warn('[api/cities] Supabase lookup failed, falling back to dataset', error)
      cities = []
    }
  }

  if (!cities.length) {
    cities = await listDatasetCities()
    source = 'dataset'
  }

  const payload = cities.map((c) => ({ id: c.id, slug: c.slug, name: c.name }))
  return successJson({ source, cities: payload })
}
