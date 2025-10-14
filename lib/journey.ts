import { isSupabaseEnabled, getSupabase } from '@/lib/supabase/client'
import { listDatasetCities, planJourneyFromDataset, type JourneyPlanResult } from '@/lib/data/city-data'
import { supaPlanJourney } from '@/lib/data/supabase-data'

async function getCitySlugById(cityId: number): Promise<string | null> {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa.from('cities').select('slug').eq('id', cityId).maybeSingle()
        if (error) throw error
        if (data?.slug) return data.slug as string
      } catch (error) {
        console.warn('[journey] Supabase getCitySlugById failed, falling back to dataset', error)
      }
    }
  }
  const cities = await listDatasetCities()
  return cities.find((c) => c.id === cityId)?.slug ?? null
}

export async function planJourney(cityId: number, originStopId: number, destinationStopId: number): Promise<JourneyPlanResult> {
  const slug = await getCitySlugById(cityId)
  if (!slug) return { direct: [], transfer: [] }

  if (isSupabaseEnabled()) {
    try {
      return await supaPlanJourney(slug, originStopId, destinationStopId)
    } catch (error) {
      console.warn('[journey] Supabase planJourney failed, falling back to dataset', error)
    }
  }

  return planJourneyFromDataset(slug, originStopId, destinationStopId)
}
