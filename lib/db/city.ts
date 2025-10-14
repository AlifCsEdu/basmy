import { listDatasetCities, type DatasetCity } from '@/lib/data/city-data'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export type CityRecord = DatasetCity & { active?: boolean }

export async function getCities(): Promise<CityRecord[]> {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data } = await supa
          .from('cities')
          .select('id,slug,name,active')
          .order('name', { ascending: true })

        if (data?.length) {
          return data.map((city: { id: number; slug: string; name: string; active?: boolean }) => ({
            id: city.id,
            slug: city.slug,
            name: city.name,
            active: city.active ?? true,
          }))
        }
      } catch (error) {
        console.warn('[db/city] Supabase getCities failed, falling back to dataset', error)
      }
    }
  }

  return listDatasetCities()
}

export async function getCityBySlug(slug: string): Promise<CityRecord | null> {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('cities')
          .select('id,slug,name,active')
          .eq('slug', slug)
          .maybeSingle()

        if (error) throw error
        if (data) {
          const typed = data as { id: number; slug: string; name: string; active?: boolean }
          return {
            id: typed.id,
            slug: typed.slug,
            name: typed.name,
            active: typed.active ?? true,
          }
        }
      } catch (error) {
        console.warn(`[db/city] Supabase getCityBySlug(${slug}) failed, falling back to dataset`, error)
      }
    }
  }

  const datasetCities = await listDatasetCities()
  return datasetCities.find((city) => city.slug === slug) ?? null
}
