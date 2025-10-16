import { isSupabaseEnabled } from '@/lib/supabase/client'
import {
  listDatasetCities,
  listRouteSummaries,
  loadStops,
  getRouteDetail as getDatasetRouteDetail,
  getStopByNumericId as getDatasetStopByNumericId,
  getRoutesServingStop as getDatasetRoutesServingStop,
  findNearbyStops as findNearbyDatasetStops,
  getStopDepartures as getDatasetStopDepartures,
  normalizeCitySlug,
  type DatasetCity,
  type DatasetStop,
  type RouteDetail,
  type RouteSummaryItem,
  type ServingRouteMeta,
} from '@/lib/data/city-data'
import {
  supaListCities,
  supaLoadStops,
  supaListRouteSummaries,
  supaGetRouteDetail,
  supaGetStopByNumericId,
  supaGetRoutesServingStop,
  supaFindNearbyStops,
} from '@/lib/data/supabase-data'

export type DataSource = 'supabase' | 'dataset'

type PreferOptions<T> = {
  treatEmptyAsFailure?: boolean
  isEmpty?: (value: T) => boolean
  validateWithDataset?: (supabaseValue: T, datasetValue: T) => boolean | Promise<boolean>
}

function isDefaultEmpty(value: unknown) {
  if (value == null) return true
  if (Array.isArray(value)) return value.length === 0
  return false
}

async function preferSupabase<T>(
  label: string,
  supabaseFn: () => Promise<T>,
  datasetFn: () => Promise<T>,
  options: PreferOptions<T> = {}
): Promise<{ data: T; source: DataSource }> {
  const treatEmptyAsFailure = options.treatEmptyAsFailure ?? true
  const isEmpty = options.isEmpty ?? isDefaultEmpty
  const validateWithDataset = options.validateWithDataset
  let cachedDataset: T | null = null

  const getDataset = async () => {
    if (cachedDataset === null) {
      cachedDataset = await datasetFn()
    }
    return cachedDataset
  }

  if (isSupabaseEnabled()) {
    try {
      const supaValue = await supabaseFn()
      const empty = isEmpty(supaValue)
      if (!treatEmptyAsFailure || !empty) {
        if (validateWithDataset) {
          const datasetValue = await getDataset()
          const valid = await validateWithDataset(supaValue, datasetValue)
          if (!valid) {
            console.warn(`[data] Supabase validation failed for ${label}, falling back to dataset.`)
            return { data: datasetValue, source: 'dataset' }
          }
        }
        return { data: supaValue, source: 'supabase' }
      }
      if (!treatEmptyAsFailure) {
        return { data: supaValue, source: 'supabase' }
      }
      console.warn(`[data] Supabase returned empty result for ${label}, falling back to dataset.`)
    } catch (error) {
      console.warn(`[data] Supabase fetch failed for ${label}, falling back to dataset.`, error)
    }
  }

  const datasetValue = await getDataset()
  return { data: datasetValue, source: 'dataset' }
}

export async function fetchCities() {
  const minRatio = Number(process.env.SUPABASE_MIN_CITY_RATIO ?? 0.75)
  return preferSupabase<DatasetCity[]>(
    'city list',
    supaListCities,
    listDatasetCities,
    minRatio > 0
      ? {
          validateWithDataset: (supabaseValue, datasetValue) => {
            if (!Array.isArray(datasetValue) || datasetValue.length === 0) return true
            if (!Array.isArray(supabaseValue) || supabaseValue.length === 0) return false
            const ratio = supabaseValue.length / datasetValue.length
            if (ratio < minRatio) {
              console.warn(
                `[data] Supabase city list below threshold (${ratio.toFixed(2)} < ${minRatio}); using dataset.`
              )
              return false
            }
            return true
          },
        }
      : undefined
  )
}

export async function fetchRouteSummaries(slug: string) {
  const minRatio = Number(process.env.SUPABASE_MIN_ROUTE_RATIO ?? process.env.SUPABASE_MIN_CITY_RATIO ?? 0.75)
  return preferSupabase<RouteSummaryItem[]>(
    `route summaries for ${slug}`,
    () => supaListRouteSummaries(slug),
    () => listRouteSummaries(slug),
    minRatio > 0
      ? {
          validateWithDataset: (supabaseValue, datasetValue) => {
            if (!Array.isArray(datasetValue) || datasetValue.length === 0) return true
            if (!Array.isArray(supabaseValue) || supabaseValue.length === 0) return false
            const ratio = supabaseValue.length / datasetValue.length
            if (ratio < minRatio) {
              console.warn(
                `[data] Supabase result for route summaries ${slug} below threshold (${ratio.toFixed(2)} < ${minRatio}); using dataset.`
              )
              return false
            }
            return true
          },
        }
      : undefined
  )
}

export async function fetchStops(slug: string) {
  return preferSupabase<DatasetStop[]>(`stops for ${slug}`, () => supaLoadStops(slug), () => loadStops(slug))
}

export async function fetchRouteDetail(slug: string, routeCode: string) {
  return preferSupabase<RouteDetail | null>(
    `route detail for ${slug}/${routeCode}`,
    () => supaGetRouteDetail(slug, routeCode),
    () => getDatasetRouteDetail(slug, routeCode),
    { isEmpty: (detail) => detail == null }
  )
}

export async function fetchStop(slug: string, stopId: number) {
  if (isSupabaseEnabled()) {
    try {
      const supaStop = await supaGetStopByNumericId(slug, stopId)
      if (supaStop) {
        return { stop: supaStop as DatasetStop, source: 'supabase' as DataSource }
      }
    } catch (error) {
      console.warn(`[data] Supabase stop lookup failed for ${slug}/${stopId}`, error)
    }
  }
  const datasetStop = await getDatasetStopByNumericId(slug, stopId)
  return { stop: datasetStop, source: 'dataset' as DataSource }
}

export async function fetchRoutesServingStop(slug: string, stopId: number) {
  return preferSupabase<ServingRouteMeta[]>(
    `routes serving stop ${slug}/${stopId}`,
    () => supaGetRoutesServingStop(slug, stopId),
    () => getDatasetRoutesServingStop(slug, stopId)
  )
}

export async function fetchNearbyStops(slug: string, stopId: number, limit = 8) {
  return preferSupabase(
    `nearby stops for ${slug}/${stopId}`,
    () => supaFindNearbyStops(slug, stopId, limit),
    () => findNearbyDatasetStops(slug, stopId, limit)
  )
}

export async function fetchStopDepartures(slug: string, stopId: number, limit = 3) {
  const data = await getDatasetStopDepartures(normalizeCitySlug(slug), stopId, limit)
  return { data, source: 'dataset' as DataSource }
}
