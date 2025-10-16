"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'

type CityRecord = {
  id: number
  slug: string
  name: string
}

type CityContextValue = {
  cities: CityRecord[]
  currentCity: CityRecord | null
  currentCitySlug: string | null
  loading: boolean
  error: string | null
  selectCity: (slug: string) => void
  refreshCities: () => Promise<void>
}

const STORAGE_KEY = 'basmy:active-city'

const CityContext = createContext<CityContextValue | undefined>(undefined)

async function fetchCityList(signal?: AbortSignal): Promise<CityRecord[]> {
  const res = await fetch('/api/cities', { signal })
  if (!res.ok) {
    throw new Error(`Failed to load cities (${res.status})`)
  }
  const payload = await res.json()
  const list = Array.isArray(payload) ? payload : payload?.cities ?? payload?.data?.cities ?? []
  if (!Array.isArray(list)) return []
  return list
    .map((entry: any) => ({
      id: Number(entry.id ?? entry.cityId ?? 0),
      slug: String(entry.slug ?? entry.citySlug ?? ''),
      name: String(entry.name ?? entry.cityName ?? entry.slug ?? ''),
    }))
    .filter((entry) => entry.id && entry.slug && entry.name)
}

export function CityProvider({ children }: { children: ReactNode }) {
  const [cities, setCities] = useState<CityRecord[]>([])
  const [currentCitySlug, setCurrentCitySlug] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const hydratedRef = useRef(false)
  const skipInitialFetchRef = useRef(false)

  const applySlug = useCallback(
    (slug: string | null, nextCities: CityRecord[]) => {
      if (!nextCities.length) {
        setCurrentCitySlug(null)
        return
      }
      if (slug && nextCities.some((city) => city.slug === slug)) {
        setCurrentCitySlug(slug)
        return
      }
      setCurrentCitySlug(nextCities[0].slug)
    },
    []
  )

  const loadStoredSlug = useCallback(() => {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(STORAGE_KEY)
  }, [])

  const persistSlug = useCallback((slug: string | null) => {
    if (typeof window === 'undefined') return
    if (!slug) {
      window.localStorage.removeItem(STORAGE_KEY)
    } else {
      window.localStorage.setItem(STORAGE_KEY, slug)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const globalCities = (window as any).__BASMY_CITIES__
    if (!Array.isArray(globalCities) || !globalCities.length) return
    const normalized: CityRecord[] = globalCities
      .map((entry: any) => ({
        id: Number(entry.id ?? entry.cityId ?? 0),
        slug: String(entry.slug ?? entry.citySlug ?? ''),
        name: String(entry.name ?? entry.cityName ?? entry.slug ?? ''),
      }))
      .filter((entry) => entry.id && entry.slug && entry.name)
    if (!normalized.length) return
    setCities(normalized)
    const storedSlug = loadStoredSlug()
    const initialSlug = storedSlug && normalized.some((city) => city.slug === storedSlug) ? storedSlug : normalized[0].slug
    applySlug(initialSlug, normalized)
    setLoading(false)
    skipInitialFetchRef.current = true
  }, [applySlug, loadStoredSlug])

  const loadCities = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const list = await fetchCityList()
      setCities(list)
      const storedSlug = hydratedRef.current ? loadStoredSlug() : null
      applySlug(storedSlug, list)
    } catch (err) {
      console.error('[CityProvider] Failed to load cities', err)
      setError('Gagal memuatkan bandar.')
      setCities([])
      setCurrentCitySlug(null)
    } finally {
      setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applySlug, loadStoredSlug])

  useEffect(() => {
    if (typeof window === 'undefined') return
    hydratedRef.current = true
    const stored = loadStoredSlug()
    if (stored) {
      setCurrentCitySlug(stored)
    }
  }, [loadStoredSlug])

  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false
      return
    }

    const controller = new AbortController()
    fetchCityList(controller.signal)
      .then((list) => {
        setCities(list)
        const storedSlug = hydratedRef.current ? loadStoredSlug() : null
        applySlug(storedSlug ?? currentCitySlug, list)
      })
      .catch((err) => {
        if ((err as Error).name === 'AbortError') return
        console.error('[CityProvider] Initial city load failed', err)
        setError('Gagal memuatkan bandar.')
        setCities([])
        setCurrentCitySlug(null)
      })
      .finally(() => {
        setLoading(false)
      })

    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!hydratedRef.current) return
    persistSlug(currentCitySlug)
  }, [currentCitySlug, persistSlug])

  const selectCity = useCallback(
    (slug: string) => {
      if (!slug) return
      const match = cities.find((city) => city.slug === slug)
      if (!match) return
      setCurrentCitySlug(slug)
    },
    [cities]
  )

  const refreshCities = useCallback(async () => {
    await loadCities()
  }, [loadCities])

  const currentCity = useMemo(() => {
    if (!currentCitySlug) return null
    return cities.find((city) => city.slug === currentCitySlug) ?? null
  }, [cities, currentCitySlug])

  const contextValue = useMemo<CityContextValue>(
    () => ({
      cities,
      currentCity,
      currentCitySlug,
      loading,
      error,
      selectCity,
      refreshCities,
    }),
    [cities, currentCity, currentCitySlug, loading, error, selectCity, refreshCities]
  )

  return <CityContext.Provider value={contextValue}>{children}</CityContext.Provider>
}

export function useCity() {
  const context = useContext(CityContext)
  if (!context) {
    throw new Error('useCity must be used within CityProvider')
  }
  return context
}
