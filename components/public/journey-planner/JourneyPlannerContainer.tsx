'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslation } from '@/lib/i18n/context'
import { useCity } from '@/lib/context/city-context'
import { deriveNumericStopId, cleanStopCode } from '@/lib/utils/stop-id'
import { SearchForm } from './SearchForm'
import { ResultsTabs } from './ResultsTabs'
import type { JourneyDirectPlan, JourneyTransferPlan, JourneyPlanMetadata, RouteSegment, StopOption } from './types'
import { computeWalkingLeg, formatDistance } from './utils'

const MiniRouteMap = dynamic(() => import('@/components/public/mini-route-map'), { ssr: false })

type PlannerSortOption = 'fastest' | 'fewestStops' | 'fewestTransfers'

type SelectedRouteSnapshot = {
  code: string
  label: string
  stops: StopOption[]
  metadata?: JourneyPlanMetadata
  segments?: Array<{
    type: 'ride' | 'transfer'
    label: string
    color: string
    stops: StopOption[]
    metadata?: JourneyPlanMetadata
  }>
  walkingSegments?: Array<{
    from: StopOption
    to: StopOption
    minutes?: number
    distanceMeters?: number | null
    distanceText?: string | null
    direction?: string | null
  }>
}

const COLOR_SEQUENCE = ['#38bdf8', '#c084fc', '#f472b6', '#34d399', '#f97316', '#facc15']

const DEFAULT_SERVICE_SPAN = { first: '06:00', last: '22:00' }

function minutesToTimeString(minutesFromMidnight: number) {
  const hours = Math.floor(minutesFromMidnight / 60) % 24
  const mins = minutesFromMidnight % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

function estimateSchedule(planMinutes: number, stopsCount: number, segmentsCount = 1): Pick<JourneyPlanMetadata, 'frequencyMinutes' | 'firstDeparture' | 'lastDeparture'> {
  const baseFrequency = Math.max(12, Math.round(Math.max(planMinutes / (1.5 * segmentsCount), 8)))
  const variability = Math.min(6, Math.round(stopsCount / 2))
  return {
    frequencyMinutes: baseFrequency,
    firstDeparture: DEFAULT_SERVICE_SPAN.first,
    lastDeparture: minutesToTimeString(22 * 60 - variability),
  }
}

function estimateFare(stopsCount: number, segmentsCount = 1) {
  const baseFare = 1.5
  const perStop = 0.15
  const transferPenalty = segmentsCount > 1 ? 0.5 * (segmentsCount - 1) : 0
  return Number((baseFare + stopsCount * perStop + transferPenalty).toFixed(2))
}

function buildRideStops(segment: RouteSegment) {
  const stops: StopOption[] = []
  stops.push(segment.fromStop)
  segment.stops?.forEach((stop) => {
    stops.push(stop as StopOption)
  })
  stops.push(segment.toStop)
  return stops
}

function enrichDirectPlan(plan: JourneyDirectPlan): JourneyDirectPlan {
  const stopsCount = plan.stops?.length ?? plan.intermediateStops ?? 0
  const schedule = estimateSchedule(plan.minutes, stopsCount)
  const fare = estimateFare(stopsCount, 1)
  const metadata: JourneyPlanMetadata = {
    ...schedule,
    fareEstimate: fare,
    currency: 'MYR',
    walkingMinutes: 0,
    walkingDistanceMeters: 0,
    transferCount: 0,
  }
  return { ...plan, metadata }
}

function enrichTransferPlan(plan: JourneyTransferPlan): JourneyTransferPlan {
  const enrichedSegments = plan.segments.map((segment, index) => {
    const stopsCount = segment.stops?.length ?? 0
    const schedule = estimateSchedule(segment.minutes, stopsCount || 2)
    const fare = estimateFare(stopsCount || 2, 1)
    const nextSegment = plan.segments[index + 1]
    const walkingLeg = nextSegment ? computeWalkingLeg(segment.toStop, nextSegment.fromStop) : null
    const walkingMinutes = walkingLeg?.minutes ?? 0
    const metadata: JourneyPlanMetadata = {
      ...schedule,
      fareEstimate: fare,
      currency: 'MYR',
      walkingMinutes,
      walkingDistanceMeters: walkingLeg?.distanceMeters ?? null,
      transferCount: 0,
    }
    return { ...segment, metadata }
  })

  const totalStops = enrichedSegments.reduce((sum, segment) => sum + (segment.stops?.length ?? 0) + 1, 0)
  const totalWalking = enrichedSegments.reduce((sum, segment) => sum + (segment.metadata?.walkingMinutes ?? 0), 0)
  const totalWalkingDistance = enrichedSegments.reduce(
    (sum, segment) => sum + (segment.metadata?.walkingDistanceMeters ?? 0),
    0
  )
  const schedule = estimateSchedule(plan.totalMinutes, totalStops, enrichedSegments.length)
  const fare = estimateFare(totalStops, enrichedSegments.length)
  const metadata: JourneyPlanMetadata = {
    ...schedule,
    fareEstimate: fare,
    currency: 'MYR',
    walkingMinutes: totalWalking,
    walkingDistanceMeters: totalWalkingDistance,
    transferCount: Math.max(0, enrichedSegments.length - 1),
  }

  return { ...plan, segments: enrichedSegments, metadata }
}

type RecentPlan = {
  id: string
  citySlug: string
  cityName: string
  origin: { id: number; name: string }
  destination: { id: number; name: string }
  timestamp: number
}

type RouteSelectionPayload =
  | { kind: 'direct'; plan: JourneyDirectPlan }
  | { kind: 'transfer'; plan: JourneyTransferPlan }

const RECENT_PLANS_KEY = 'basmy:planner:recent:v2'
const FAVORITE_PLANS_KEY = 'basmy:planner:favorites:v1'

type FavoritePlan = {
  id: string
  citySlug: string
  cityName: string
  planId: string
  type: 'direct' | 'transfer'
  origin: { id: number; name: string }
  destination: { id: number; name: string }
  routeLabel: string
  metadata?: JourneyPlanMetadata
  savedAt: number
}

type PendingSelection = {
  citySlug: string
  origin: { id: number; name: string }
  destination: { id: number; name: string }
}

function hashString(value: string) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return hash
}

function favoriteIdentifier(
  citySlug: string,
  type: 'direct' | 'transfer',
  planId: string,
  originId: number,
  destinationId: number
) {
  return `${citySlug}:${type}:${planId}:${originId}:${destinationId}`
}

function dedupeStops(stops: StopOption[]) {
  const seen = new Set<number>()
  const result: StopOption[] = []

  for (const stop of stops) {
    if (!stop) continue
    const id = typeof stop.id === 'number' ? stop.id : Math.abs(hashString(stop.name ?? ''))
    if (seen.has(id)) continue
    seen.add(id)
    result.push({ ...stop, id })
  }

  return result
}

function countSegmentStops(plan: JourneyTransferPlan) {
  return plan.segments.reduce((total, segment) => total + (segment.stops?.length ?? 0), 0)
}

export function JourneyPlannerContainer() {
  const { t } = useTranslation()
  const { cities, currentCity, currentCitySlug, loading: loadingCities, selectCity } = useCity()

  const [stops, setStops] = useState<StopOption[]>([])
  const [origin, setOrigin] = useState('')
  const [destination, setDestination] = useState('')
  const [directPlans, setDirectPlans] = useState<JourneyDirectPlan[]>([])
  const [transferPlans, setTransferPlans] = useState<JourneyTransferPlan[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [activeTab, setActiveTab] = useState<'direct' | 'transfer'>('direct')
  const [sortOption, setSortOption] = useState<PlannerSortOption>('fastest')
  const [selectedRoute, setSelectedRoute] = useState<SelectedRouteSnapshot | null>(null)
  const [recentPlans, setRecentPlans] = useState<RecentPlan[]>([])
  const [favorites, setFavorites] = useState<FavoritePlan[]>([])
  const pendingPlanRef = useRef<PendingSelection | null>(null)
  const pendingHighlightRef = useRef<{ type: 'direct' | 'transfer'; planId: string } | null>(null)
  const [filters, setFilters] = useState<{ lowTransfers: boolean; shortWalk: boolean }>({ lowTransfers: false, shortWalk: false })
  const [panelOpen, setPanelOpen] = useState(true)
  const [mapRefreshKey, setMapRefreshKey] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setMapRefreshKey((key) => key + 1), 350)
    return () => clearTimeout(timer)
  }, [panelOpen])

  const activeCitySlug = currentCity?.slug ?? currentCitySlug ?? ''

  const cityNameMap = useMemo(() => {
    const map = new Map<string, string>()
    cities.forEach((city) => map.set(city.slug, city.name))
    return map
  }, [cities])

  const favoriteIdSet = useMemo(() => new Set(favorites.map((favorite) => favorite.id)), [favorites])

  const plannerErrors = useMemo(() => {
    const dictionary = (t.planner?.error ?? {}) as Record<string, string>
    return {
      selectAll: dictionary.selectAll ?? 'Please select city and origin/destination stops.',
      mustDiffer: dictionary.mustDiffer ?? 'Origin and destination must differ.',
      generic: dictionary.generic ?? 'Failed to load suggestions. Please try again later.',
    }
  }, [t])

  const formatMinutes = useCallback(
    (minutes: number) => {
      if (!Number.isFinite(minutes) || minutes <= 0) return `0 ${t.planner?.min ?? 'min'}`
      if (minutes < 60) return `${minutes} ${t.planner?.min ?? 'min'}`
      const hours = Math.floor(minutes / 60)
      const remainder = minutes % 60
      if (remainder === 0) return `${hours}h`
      return `${hours}h ${remainder}${t.planner?.min ?? 'min'}`
    },
    [t]
  )

  const stopsByName = useMemo(() => {
    const map = new Map<string, StopOption[]>()
    for (const stop of stops) {
      const key = stop.name?.trim().toLowerCase()
      if (!key) continue
      const existing = map.get(key)
      if (existing) {
        existing.push(stop)
      } else {
        map.set(key, [stop])
      }
    }
    return map
  }, [stops])

  const matchStopByName = useCallback(
    (name: string | undefined | null): StopOption | null => {
      if (!name) return null
      const key = name.trim().toLowerCase()
      if (!key) return null
      const matches = stopsByName.get(key)
      if (matches && matches.length) return matches[0]
      const fallbackId = Math.abs(hashString(`${activeCitySlug}-${key}`))
      return { id: fallbackId || Math.abs(hashString(key)), name }
    },
    [activeCitySlug, stopsByName]
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(RECENT_PLANS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      const normalized: RecentPlan[] = parsed
        .map((entry: any) => ({
          id: String(entry.id ?? `${entry.citySlug}-${entry.origin?.id}-${entry.destination?.id}`),
          citySlug: String(entry.citySlug ?? ''),
          cityName: String(entry.cityName ?? entry.citySlug ?? ''),
          origin: { id: Number(entry.origin?.id ?? 0), name: String(entry.origin?.name ?? '') },
          destination: { id: Number(entry.destination?.id ?? 0), name: String(entry.destination?.name ?? '') },
          timestamp: Number(entry.timestamp ?? Date.now()),
        }))
        .filter((plan) => Boolean(plan.citySlug) && plan.origin.id && plan.destination.id && plan.origin.name && plan.destination.name)
      setRecentPlans(normalized.slice(0, 5))
    } catch (loadError) {
      console.warn('[JourneyPlanner] failed to load recents', loadError)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(FAVORITE_PLANS_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (!Array.isArray(parsed)) return
      const normalized = (parsed as any[])
        .map((entry): FavoritePlan => ({
          id: String(entry.id ?? ''),
          citySlug: String(entry.citySlug ?? ''),
          cityName: String(entry.cityName ?? entry.citySlug ?? ''),
          planId: String(entry.planId ?? ''),
          type: entry.type === 'transfer' ? 'transfer' : 'direct',
          origin: { id: Number(entry.origin?.id ?? 0), name: String(entry.origin?.name ?? '') },
          destination: { id: Number(entry.destination?.id ?? 0), name: String(entry.destination?.name ?? '') },
          routeLabel: String(entry.routeLabel ?? ''),
          metadata: entry.metadata ?? undefined,
          savedAt: Number(entry.savedAt ?? Date.now()),
        }))
        .filter((favorite) => favorite.id && favorite.citySlug && favorite.planId && favorite.origin.id && favorite.destination.id)
      setFavorites(normalized.slice(0, 20))
    } catch (loadError) {
      console.warn('[JourneyPlanner] failed to load favorites', loadError)
    }
  }, [])

  const runPlannerSearch = useCallback(
    async (citySlug: string, originId: string, destinationId: string) => {
      if (!citySlug || !originId || !destinationId) {
        setError(plannerErrors.selectAll)
        return false
      }
      if (originId === destinationId) {
        setError(plannerErrors.mustDiffer)
        return false
      }

      setLoading(true)
      setError('')
      setHasSearched(true)
      setSelectedRoute(null)

      try {
        const res = await fetch(`/api/${citySlug}/journey-planner`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            originStopId: Number(originId),
            destinationStopId: Number(destinationId),
            originId: Number(originId),
            destinationId: Number(destinationId),
          }),
        })

        if (!res.ok) throw new Error('Failed to search routes')

        const payload = await res.json()
        const data = payload?.data ?? payload
        const journey = data?.journey ?? data

        const directRaw = Array.isArray(journey?.direct)
          ? journey.direct
          : Array.isArray(data?.directRoutes)
          ? data.directRoutes
          : []

        const transferRaw = Array.isArray(journey?.transfer)
          ? journey.transfer
          : Array.isArray(data?.transferRoutes)
          ? data.transferRoutes
          : []

        const direct = Array.isArray(directRaw) ? (directRaw as JourneyDirectPlan[]).map(enrichDirectPlan) : []
        const transfer = Array.isArray(transferRaw) ? (transferRaw as JourneyTransferPlan[]).map(enrichTransferPlan) : []

        setDirectPlans(direct)
        setTransferPlans(transfer)

        if (direct.length === 0 && transfer.length > 0) {
          setActiveTab('transfer')
        } else {
          setActiveTab('direct')
        }

        return true
      } catch (searchError) {
        console.error('Error searching routes:', searchError)
        setError(plannerErrors.generic)
        return false
      } finally {
        setLoading(false)
      }
    },
    [plannerErrors.generic, plannerErrors.mustDiffer, plannerErrors.selectAll]
  )

  useEffect(() => {
    if (!activeCitySlug) return
    const controller = new AbortController()

    async function loadStops() {
      try {
        const res = await fetch(`/api/${activeCitySlug}/stops`, { signal: controller.signal })
        if (!res.ok) throw new Error('Failed to fetch stops')
        const raw = await res.json()
        const payload = Array.isArray(raw) ? raw : raw?.stops ?? raw?.data?.stops ?? []
        const nextStops = Array.isArray(payload) ? (payload as any[]) : []
        const sanitizedStops: StopOption[] = nextStops
          .map((stop) => {
            const idCandidate = stop.id ?? stop.stop_id ?? stop.stopId ?? stop.stop_code ?? null
            const numericId = deriveNumericStopId(idCandidate)
            if (!Number.isFinite(numericId)) return null
            return {
              ...stop,
              id: numericId,
              code: cleanStopCode(stop.code ?? stop.stop_code ?? null),
              routes: Array.isArray(stop.routes)
                ? stop.routes
                : Array.isArray(stop.servingRoutes)
                ? stop.servingRoutes
                : [],
            } as StopOption
          })
          .filter((stop): stop is StopOption => Boolean(stop))
        setStops(sanitizedStops)

        const pendingPlan = pendingPlanRef.current
        if (pendingPlan && pendingPlan.citySlug === activeCitySlug) {
          const originMatch = sanitizedStops.find((stop) => stop.id === pendingPlan.origin.id)
          const destinationMatch = sanitizedStops.find((stop) => stop.id === pendingPlan.destination.id)
          if (originMatch && destinationMatch) {
            setOrigin(String(originMatch.id))
            setDestination(String(destinationMatch.id))
            pendingPlanRef.current = null
            void runPlannerSearch(activeCitySlug, String(originMatch.id), String(destinationMatch.id))
            return
          }
        }

        const hasOrigin = sanitizedStops.some((stop) => String(stop.id) === origin)
        const hasDestination = sanitizedStops.some((stop) => String(stop.id) === destination)

        if (!pendingPlan && sanitizedStops.length >= 2 && (!hasOrigin || !hasDestination)) {
          setOrigin(String(sanitizedStops[0].id))
          setDestination(String(sanitizedStops[1].id))
        }
      } catch (stopsError: any) {
        if (stopsError?.name === 'AbortError') return
        console.error('Error fetching stops:', stopsError)
        setError(plannerErrors.generic)
      }
    }

    loadStops()
    return () => controller.abort()
  }, [activeCitySlug, destination, origin, plannerErrors.generic, runPlannerSearch])

  const originStop = useMemo(() => stops.find((stop) => String(stop.id) === origin) ?? null, [origin, stops])
  const destinationStop = useMemo(() => stops.find((stop) => String(stop.id) === destination) ?? null, [destination, stops])

  useEffect(() => {
    if (!hasSearched || loading) return
    if (!activeCitySlug) return
    if (!originStop || !destinationStop) return
    if (!directPlans.length && !transferPlans.length) return

    const cityName = cities.find((city) => city.slug === activeCitySlug)?.name ?? activeCitySlug
    const entry: RecentPlan = {
      id: `${activeCitySlug}-${originStop.id}-${destinationStop.id}`,
      citySlug: activeCitySlug,
      cityName,
      origin: { id: originStop.id, name: originStop.name },
      destination: { id: destinationStop.id, name: destinationStop.name },
      timestamp: Date.now(),
    }

    setRecentPlans((prev) => {
      const filtered = prev.filter((plan) => plan.id !== entry.id)
      const next = [entry, ...filtered].slice(0, 5)
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(RECENT_PLANS_KEY, JSON.stringify(next))
        } catch (storeError) {
          console.warn('[JourneyPlanner] failed to persist recents', storeError)
        }
      }
      return next
    })
  }, [activeCitySlug, cities, destinationStop, directPlans, hasSearched, loading, originStop, transferPlans])

  const sortedDirectPlans = useMemo(() => {
    const list = [...directPlans]
    if (sortOption === 'fewestStops') {
      list.sort((a, b) => (a.intermediateStops ?? 0) - (b.intermediateStops ?? 0) || a.minutes - b.minutes)
    } else {
      list.sort((a, b) => a.minutes - b.minutes)
    }
    return list
  }, [directPlans, sortOption])

  const sortedTransferPlans = useMemo(() => {
    const list = [...transferPlans]
    if (sortOption === 'fewestTransfers') {
      list.sort((a, b) => a.segments.length - b.segments.length || a.totalMinutes - b.totalMinutes)
    } else if (sortOption === 'fewestStops') {
      list.sort((a, b) => countSegmentStops(a) - countSegmentStops(b) || a.totalMinutes - b.totalMinutes)
    } else {
      list.sort((a, b) => a.totalMinutes - b.totalMinutes)
    }
    return list
  }, [sortOption, transferPlans])

  const filtersActive = filters.lowTransfers || filters.shortWalk

  const filteredDirectPlans = useMemo(() => {
    let list = [...sortedDirectPlans]
    if (filters.shortWalk) {
      list = list.filter((plan) => (plan.metadata?.walkingMinutes ?? 0) <= 5)
    }
    return list
  }, [sortedDirectPlans, filters.shortWalk])

  const filteredTransferPlans = useMemo(() => {
    let list = [...sortedTransferPlans]
    if (filters.lowTransfers) {
      list = list.filter((plan) => plan.metadata?.transferCount == null || plan.metadata.transferCount <= 1)
    }
    if (filters.shortWalk) {
      list = list.filter((plan) => (plan.metadata?.walkingMinutes ?? 0) <= 8)
    }
    return list
  }, [sortedTransferPlans, filters.lowTransfers, filters.shortWalk])

  const favoriteIdForPlan = useCallback(
    (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan): string | null => {
      if (!activeCitySlug) return null
      if (type === 'direct') {
        const direct = plan as JourneyDirectPlan
        const originId = Number(direct.originStop.id)
        const destinationId = Number(direct.destinationStop.id)
        if (Number.isNaN(originId) || Number.isNaN(destinationId)) return null
        return favoriteIdentifier(activeCitySlug, type, direct.id, originId, destinationId)
      }
      const transfer = plan as JourneyTransferPlan
      const firstSegment = transfer.segments[0]
      const lastSegment = transfer.segments[transfer.segments.length - 1]
      if (!firstSegment || !lastSegment) return null
      const originId = Number(firstSegment.fromStop.id)
      const destinationId = Number(lastSegment.toStop.id)
      if (Number.isNaN(originId) || Number.isNaN(destinationId)) return null
      return favoriteIdentifier(activeCitySlug, type, transfer.id, originId, destinationId)
    },
    [activeCitySlug]
  )

  const computeFavoritePayload = useCallback(
    (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan): FavoritePlan | null => {
      const favoriteId = favoriteIdForPlan(type, plan)
      if (!favoriteId || !activeCitySlug) return null
      const cityName = cityNameMap.get(activeCitySlug) ?? activeCitySlug

      if (type === 'direct') {
        const direct = plan as JourneyDirectPlan
        const originId = Number(direct.originStop.id)
        const destinationId = Number(direct.destinationStop.id)
        if (Number.isNaN(originId) || Number.isNaN(destinationId)) return null
        return {
          id: favoriteId,
          citySlug: activeCitySlug,
          cityName,
          planId: direct.id,
          type,
          origin: { id: originId, name: direct.originStop.name },
          destination: { id: destinationId, name: direct.destinationStop.name },
          routeLabel: direct.route.directionName ? `${direct.route.code} • ${direct.route.directionName}` : `Route ${direct.route.code}`,
          metadata: direct.metadata,
          savedAt: Date.now(),
        }
      }

      const transfer = plan as JourneyTransferPlan
      const firstSegment = transfer.segments[0]
      const lastSegment = transfer.segments[transfer.segments.length - 1]
      if (!firstSegment || !lastSegment) return null
      const originId = Number(firstSegment.fromStop.id)
      const destinationId = Number(lastSegment.toStop.id)
      if (Number.isNaN(originId) || Number.isNaN(destinationId)) return null
      return {
        id: favoriteId,
        citySlug: activeCitySlug,
        cityName,
        planId: transfer.id,
        type,
        origin: { id: originId, name: firstSegment.fromStop.name },
        destination: { id: destinationId, name: lastSegment.toStop.name },
        routeLabel: transfer.segments.map((segment) => segment.route.code).join(' • '),
        metadata: transfer.metadata,
        savedAt: Date.now(),
      }
    },
    [activeCitySlug, cityNameMap, favoriteIdForPlan]
  )

  const handleToggleFavorite = useCallback(
    (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan) => {
      const favoritePayload = computeFavoritePayload(type, plan)
      if (!favoritePayload) return
      setFavorites((prev) => {
        const exists = prev.some((favorite) => favorite.id === favoritePayload.id)
        const filtered = prev.filter((favorite) => favorite.id !== favoritePayload.id)
        const next = exists ? filtered : [favoritePayload, ...filtered].slice(0, 20)
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(FAVORITE_PLANS_KEY, JSON.stringify(next))
        }
        return next
      })
    },
    [computeFavoritePayload]
  )

  const handleRemoveFavorite = useCallback((favoriteId: string) => {
    setFavorites((prev) => {
      const next = prev.filter((favorite) => favorite.id !== favoriteId)
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(FAVORITE_PLANS_KEY, JSON.stringify(next))
      }
      return next
    })
  }, [])

  const isPlanFavorite = useCallback(
    (type: 'direct' | 'transfer', plan: JourneyDirectPlan | JourneyTransferPlan) => {
      const favoriteId = favoriteIdForPlan(type, plan)
      if (!favoriteId) return false
      return favoriteIdSet.has(favoriteId)
    },
    [favoriteIdForPlan, favoriteIdSet]
  )

  const plannerStats = useMemo(() => {
    if (!hasSearched || (!directPlans.length && !transferPlans.length)) return null

    const uniqueRoutes = new Set<string>()
    const uniqueStops = new Set<string>()
    let fastest: number | null = null
    let totalMinutes = 0
    let optionCount = 0

    for (const plan of directPlans) {
      uniqueRoutes.add(plan.route.code)
      uniqueStops.add(plan.originStop.name)
      uniqueStops.add(plan.destinationStop.name)
      plan.stops?.forEach((stop) => uniqueStops.add(stop.name))
      fastest = fastest == null ? plan.minutes : Math.min(fastest, plan.minutes)
      totalMinutes += plan.minutes
      optionCount += 1
    }

    for (const plan of transferPlans) {
      plan.segments.forEach((segment) => {
        uniqueRoutes.add(segment.route.code)
        uniqueStops.add(segment.fromStop.name)
        uniqueStops.add(segment.toStop.name)
        segment.stops?.forEach((stop) => uniqueStops.add(stop.name))
      })
      fastest = fastest == null ? plan.totalMinutes : Math.min(fastest, plan.totalMinutes)
      totalMinutes += plan.totalMinutes
      optionCount += 1
    }

    const averageMinutes = optionCount ? Math.round(totalMinutes / optionCount) : null

    return {
      totalOptions: optionCount,
      directCount: directPlans.length,
      transferCount: transferPlans.length,
      fastestMinutes: fastest,
      averageMinutes,
      uniqueStops: uniqueStops.size,
      uniqueRoutes: uniqueRoutes.size,
    }
  }, [directPlans, hasSearched, transferPlans])

  const hasResults = hasSearched && !loading && (directPlans.length > 0 || transferPlans.length > 0)

  const itinerarySteps = useMemo(() => {
    if (!selectedRoute) return []
    const steps: Array<{ kind: 'ride' | 'walk'; title: string; subtitle?: string }> = []
    selectedRoute.segments?.forEach((segment, index) => {
      const rideMeta = segment.metadata
      const rideDetails: string[] = []
      if (rideMeta?.frequencyMinutes) rideDetails.push(`Every ${rideMeta.frequencyMinutes} min`)
      if (rideMeta?.fareEstimate != null) {
        rideDetails.push(`${rideMeta.currency === 'MYR' ? 'RM' : rideMeta.currency ?? 'RM'} ${rideMeta.fareEstimate.toFixed(2)}`)
      }
      steps.push({
        kind: 'ride',
        title: segment.label,
        subtitle: rideDetails.length ? rideDetails.join(' · ') : undefined,
      })

      const walk = selectedRoute.walkingSegments?.[index]
      if (walk) {
        const walkParts: string[] = []
        if (walk.distanceText) walkParts.push(walk.distanceText)
        else if (walk.distanceMeters != null) {
          const fallback = formatDistance(walk.distanceMeters)
          if (fallback) walkParts.push(fallback)
        }
        if (walk.direction) walkParts.push(`towards ${walk.direction}`)
        const walkTitle = `Walk ${walkParts.filter(Boolean).join(' ')}`.trim()
        steps.push({
          kind: 'walk',
          title: walkTitle,
          subtitle: `≈ ${walk.minutes ?? 4} min to ${walk.to.name}`,
        })
      }
    })
    return steps
  }, [selectedRoute])

  const handleRouteHighlight = useCallback(
    (payload: RouteSelectionPayload) => {
      if (payload.kind === 'direct') {
        const plan = payload.plan
        const originStopMatch = matchStopByName(plan.originStop.name) ?? plan.originStop
        const destinationMatch = matchStopByName(plan.destinationStop.name) ?? plan.destinationStop
        const intermediate = plan.stops?.map((stop) => matchStopByName(stop.name) ?? (stop as StopOption)) ?? []
        const rideStops = dedupeStops([originStopMatch, ...intermediate, destinationMatch])
        setSelectedRoute({
          code: plan.route.code,
          label: plan.route.directionName ? `${plan.route.code} • ${plan.route.directionName}` : `Route ${plan.route.code}`,
          stops: rideStops,
          metadata: plan.metadata,
          segments: [
            {
              type: 'ride',
              label: plan.route.directionName ? `${plan.route.code} • ${plan.route.directionName}` : `Route ${plan.route.code}`,
              color: COLOR_SEQUENCE[0],
              stops: rideStops,
              metadata: plan.metadata,
            },
          ],
          walkingSegments: [],
        })
        return
      }

      const plan = payload.plan
      const rideSegments = plan.segments.map((segment, index) => {
        const start = matchStopByName(segment.fromStop.name) ?? segment.fromStop
        const end = matchStopByName(segment.toStop.name) ?? segment.toStop
        const intermediateStops = segment.stops?.map((stop) => matchStopByName(stop.name) ?? (stop as StopOption)) ?? []
        const stops = dedupeStops([start, ...intermediateStops, end])
        return {
          type: 'ride' as const,
          label: segment.route.directionName ? `${segment.route.code} • ${segment.route.directionName}` : `Route ${segment.route.code}`,
          color: COLOR_SEQUENCE[index % COLOR_SEQUENCE.length],
          stops,
          metadata: segment.metadata,
        }
      })

      const walkingSegments =
        plan.segments.length > 1
          ? plan.segments.slice(0, -1).map((segment, index) => {
              const from = matchStopByName(segment.toStop.name) ?? segment.toStop
              const next = plan.segments[index + 1]
              const to = matchStopByName(next.fromStop.name) ?? next.fromStop
              const walking = computeWalkingLeg(segment.toStop, next.fromStop)
              return {
                from,
                to,
                minutes: walking.minutes,
                distanceMeters: walking.distanceMeters,
                distanceText: walking.distanceText,
                direction: walking.direction,
              }
            })
          : []

      const sequence = dedupeStops(rideSegments.flatMap((segment) => segment.stops))

      setSelectedRoute({
        code: plan.segments.map((segment) => segment.route.code).join(' • '),
        label: `${plan.segments.length} ${plan.segments.length === 1 ? 'segment' : 'segments'} • ${plan.transferStop.name}`,
        stops: sequence,
        metadata: plan.metadata,
        segments: rideSegments,
        walkingSegments,
      })
    },
    [matchStopByName]
  )

  useEffect(() => {
    const pending = pendingHighlightRef.current
    if (!pending) return
    if (pending.type === 'direct') {
      const plan = directPlans.find((candidate) => candidate.id === pending.planId)
      if (!plan) return
      handleRouteHighlight({ kind: 'direct', plan })
      pendingHighlightRef.current = null
    } else {
      const plan = transferPlans.find((candidate) => candidate.id === pending.planId)
      if (!plan) return
      handleRouteHighlight({ kind: 'transfer', plan })
      pendingHighlightRef.current = null
    }
  }, [directPlans, transferPlans, handleRouteHighlight])

  const handleRecentPlanApply = useCallback(
    (plan: RecentPlan) => {
      pendingPlanRef.current = { citySlug: plan.citySlug, origin: plan.origin, destination: plan.destination }
      setError('')
      setSelectedRoute(null)
      setHasSearched(false)

      if (plan.citySlug !== activeCitySlug) {
        selectCity(plan.citySlug)
      } else {
        setOrigin(String(plan.origin.id))
        setDestination(String(plan.destination.id))
        pendingPlanRef.current = null
        void runPlannerSearch(plan.citySlug, String(plan.origin.id), String(plan.destination.id))
      }
    },
    [activeCitySlug, runPlannerSearch, selectCity]
  )

  const handleClearRecents = useCallback(() => {
    setRecentPlans([])
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(RECENT_PLANS_KEY)
    }
  }, [])

  const handleApplyFavorite = useCallback(
    (favorite: FavoritePlan) => {
      pendingPlanRef.current = { citySlug: favorite.citySlug, origin: favorite.origin, destination: favorite.destination }
      pendingHighlightRef.current = { type: favorite.type, planId: favorite.planId }
      setError('')
      setSelectedRoute(null)
      setHasSearched(false)

      if (favorite.citySlug !== activeCitySlug) {
        selectCity(favorite.citySlug)
      } else {
        setOrigin(String(favorite.origin.id))
        setDestination(String(favorite.destination.id))
        pendingPlanRef.current = null
        void runPlannerSearch(favorite.citySlug, String(favorite.origin.id), String(favorite.destination.id)).then((success) => {
          if (!success) {
            pendingHighlightRef.current = null
          }
        })
      }
    },
    [activeCitySlug, runPlannerSearch, selectCity]
  )

  const renderStopSummary = (label: string, stop: StopOption | null, accent: 'origin' | 'destination') => {
    const routes = stop?.routes ?? []
    const accentClass =
      accent === 'origin'
        ? 'from-emerald-500/20 to-emerald-500/5 border-emerald-400/25'
        : 'from-pink-500/20 to-pink-500/5 border-pink-400/25'
    return (
      <div className={`rounded-2xl border bg-gradient-to-br p-4 shadow-lg shadow-black/10 transition hover:border-white/30 ${accentClass}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.3em] text-white/60">{label}</span>
          {stop?.code ? (
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] font-semibold text-white/70">{stop.code}</span>
          ) : null}
        </div>
        <p className="mt-2 text-base font-semibold text-white">
          {stop ? stop.name : t.planner?.noStops ?? 'No stop selected'}
        </p>
        {routes.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {routes.slice(0, 4).map((route) => (
              <span
                key={route}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/80"
              >
                <svg className="h-3 w-3 text-white/70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                {route}
              </span>
            ))}
            {routes.length > 4 ? <span className="text-xs text-white/50">+{routes.length - 4}</span> : null}
          </div>
        ) : (
          <p className="mt-3 text-xs text-white/50">{t.planner?.mapNoRoutesAtStop ?? 'No route metadata for this stop yet.'}</p>
        )}
        {typeof stop?.latitude === 'number' && typeof stop?.longitude === 'number' ? (
          <p className="mt-3 text-xs text-white/45">
            {stop.latitude.toFixed(4)}, {stop.longitude.toFixed(4)}
          </p>
        ) : null}
      </div>
    )
  }


  const showMap = hasResults || stops.length > 0 || loading

  const renderPanelContent = (scrollClass: string) => (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4 lg:px-6 lg:py-6">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-white/45">
            {t.planner?.quickPlanner ?? 'Quick planner'}
          </p>
          <h2 className="text-lg font-semibold text-white lg:text-xl">
            {t.planner?.title ?? 'Plan your bus journey'}
          </h2>
          <p className="hidden text-xs text-white/55 lg:block">
            {t.planner?.subtitle ??
              'Select a city, choose your origin and destination stops, then compare direct or transfer journeys.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPanelOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70 transition hover:border-white/35 hover:text-white lg:hidden"
        >
          {panelOpen ? 'Lihat peta' : 'Buka panel'}
        </button>
      </div>

      <div className={scrollClass}>
        <SearchForm
          stops={stops}
          originStopId={origin}
          destinationStopId={destination}
          onOriginChange={setOrigin}
          onDestinationChange={setDestination}
          onSwapStops={() => {
            setOrigin(destination)
            setDestination(origin)
          }}
          onSubmit={(event) => {
            event.preventDefault()
            if (activeCitySlug) {
              void runPlannerSearch(activeCitySlug, origin, destination)
            } else {
              setError(plannerErrors.selectAll)
            }
          }}
          isLoading={loading}
          error={error}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          {renderStopSummary(t.planner?.originStop ?? 'Origin stop', originStop, 'origin')}
          {renderStopSummary(t.planner?.destinationStop ?? 'Destination stop', destinationStop, 'destination')}
        </div>

        {plannerStats && (
          <div
            className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-[0_20px_45px_rgba(15,23,42,0.35)]"
            data-testid="planner-metrics"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
                {t.planner?.metrics?.title ?? 'Journey insights'}
              </h3>
              <span className="text-xs font-semibold text-white/60">
                {plannerStats.totalOptions} {t.planner?.options ?? 'options'}
              </span>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.3em] text-white/50">
                  {t.planner?.metrics?.fastest ?? 'Fastest option'}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-white">
                  {plannerStats.fastestMinutes != null ? formatMinutes(plannerStats.fastestMinutes) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.3em] text-white/50">
                  {t.planner?.metrics?.average ?? 'Average travel time'}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-white">
                  {plannerStats.averageMinutes != null ? formatMinutes(plannerStats.averageMinutes) : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.3em] text-white/50">
                  {t.planner?.metrics?.coverage ?? 'Stops covered'}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-white">{plannerStats.uniqueStops}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.3em] text-white/50">
                  {t.planner?.metrics?.routes ?? 'Routes involved'}
                </dt>
                <dd className="mt-1 text-lg font-semibold text-white">{plannerStats.uniqueRoutes}</dd>
              </div>
            </dl>
          </div>
        )}

        {hasResults && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-xs text-white/70 sm:text-sm">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-3">
                <span className="uppercase tracking-[0.3em] text-white/60">{t.planner?.sort?.label ?? 'Sort by'}</span>
                <div className="flex flex-wrap gap-2">
                  {(['fastest', 'fewestStops', 'fewestTransfers'] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSortOption(option)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-400 ${
                        sortOption === option
                          ? 'bg-gradient-to-r from-pink-500 to-pink-600 text-white shadow-lg shadow-pink-500/30'
                          : 'bg-white/10 text-white/70 hover:bg-white/20'
                      }`}
                    >
                      {option === 'fastest'
                        ? t.planner?.sort?.fastest ?? 'Fastest'
                        : option === 'fewestStops'
                        ? t.planner?.sort?.fewestStops ?? 'Fewest stops'
                        : t.planner?.sort?.fewestTransfers ?? 'Fewest transfers'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="uppercase tracking-[0.3em] text-white/60">{t.planner?.filters?.label ?? 'Filters'}</span>
                <button
                  type="button"
                  onClick={() => setFilters((current) => ({ ...current, lowTransfers: !current.lowTransfers }))}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-400 ${
                    filters.lowTransfers ? 'bg-pink-500/20 text-white shadow-inner shadow-pink-500/30' : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  ≤1 {t.planner?.filters?.lowTransfers ?? 'transfer'}
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((current) => ({ ...current, shortWalk: !current.shortWalk }))}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pink-400 ${
                    filters.shortWalk ? 'bg-pink-500/20 text-white shadow-inner shadow-pink-500/30' : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  {t.planner?.filters?.shortWalk ?? 'Short walk'}
                </button>
                {filtersActive ? (
                  <button
                    type="button"
                    onClick={() => setFilters({ lowTransfers: false, shortWalk: false })}
                    className="text-xs text-pink-300 transition hover:text-pink-100"
                  >
                    {t.planner?.filters?.clear ?? 'Clear filters'}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {hasResults && (
          <>
            <ResultsTabs
              directPlans={filteredDirectPlans}
              transferPlans={filteredTransferPlans}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              formatMinutes={formatMinutes}
              onSelectRoute={handleRouteHighlight}
              onSaveFavorite={handleToggleFavorite}
              isFavorite={isPlanFavorite}
            />
            {filtersActive && filteredDirectPlans.length === 0 && filteredTransferPlans.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-slate-900/60 p-4 text-xs text-white/60 sm:text-sm">
                {t.planner?.filters?.empty ?? 'No routes match the current filters. Try relaxing your constraints.'}
              </p>
            ) : null}
          </>
        )}

        {hasSearched && !loading && directPlans.length === 0 && transferPlans.length === 0 && (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-8 text-center">
            <svg className="mx-auto h-12 w-12 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M12 12h.01M12 12h.01M12 12h.01M12 12h.01" />
            </svg>
            <p className="mt-4 text-white/60">{t.planner?.noRoutesFound ?? 'No routes found between these stops'}</p>
            <p className="mt-2 text-sm text-white/40">
              {t.planner?.tryDifferentStops ?? 'Try selecting different stops or a neighbouring interchange.'}
            </p>
          </div>
        )}

        {loading && (
          <div className="space-y-4">
            <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
            <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
            <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
          </div>
        )}

        <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6" data-testid="planner-selected-route">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
              {t.planner?.selectedRoute ?? 'Selected route'}
            </h3>
            {selectedRoute ? (
              <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/70">
                {selectedRoute.stops.length}{' '}
                {selectedRoute.stops.length === 1 ? t.planner?.stopSingular ?? 'stop' : t.planner?.stopPlural ?? 'stops'}
              </span>
            ) : null}
          </div>
          {selectedRoute ? (
            <>
              <div className="mt-4 space-y-2 text-sm text-white/70">
                <div className="flex items-center gap-2 text-base font-semibold text-white">
                  <span className="rounded-full bg-pink-500/20 px-2 py-0.5 text-xs uppercase tracking-[0.3em] text-pink-200">Route</span>
                  <span>{selectedRoute.code}</span>
                </div>
                {selectedRoute.metadata ? (
                  <div className="flex flex-wrap gap-3 text-xs text-white/50">
                    {selectedRoute.metadata.fareEstimate != null ? (
                      <span>
                        Fare ~ {(selectedRoute.metadata.currency === 'MYR' ? 'RM' : selectedRoute.metadata.currency ?? 'RM')}{' '}
                        {selectedRoute.metadata.fareEstimate.toFixed(2)}
                      </span>
                    ) : null}
                    {selectedRoute.metadata.frequencyMinutes ? (
                      <span>Every {selectedRoute.metadata.frequencyMinutes} min</span>
                    ) : null}
                    {selectedRoute.metadata.firstDeparture || selectedRoute.metadata.lastDeparture ? (
                      <span>
                        {selectedRoute.metadata.firstDeparture ?? '--'} – {selectedRoute.metadata.lastDeparture ?? '--'}
                      </span>
                    ) : null}
                    {selectedRoute.metadata.walkingMinutes ? <span>{selectedRoute.metadata.walkingMinutes} min walking</span> : null}
                  </div>
                ) : null}
                {itinerarySteps.length ? (
                  <ol className="mt-4 space-y-3 text-sm text-white/70">
                    {itinerarySteps.map((step, idx) => (
                      <li key={`itinerary-${idx}`} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
                        <span className="mt-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white/70">
                          {step.kind === 'ride' ? (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                              <rect x="3" y="4" width="18" height="12" rx="2" />
                              <path d="M8 20h.01M16 20h.01M3 13h18" />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 5.5a2 2 0 1 1-3 0 2 2 0 0 1 3 0ZM9 20l1.5-6m4.5 6-1-4m-3.5-2 2-2 3 2 3.5-3.5" />
                            </svg>
                          )}
                        </span>
                        <div className="flex-1">
                          <div className="font-semibold text-white/90">{step.title}</div>
                          {step.subtitle ? <div className="text-xs text-white/55">{step.subtitle}</div> : null}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : null}
                <ol className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-2 text-sm text-white/70">
                  {selectedRoute.stops.map((stop, index) => (
                    <li
                      key={`${stop.id}-${index}`}
                      className="flex items-start gap-3 rounded-2xl border border-white/5 bg-white/5 px-3 py-2"
                    >
                      <span className="mt-1 h-6 w-6 flex-shrink-0 rounded-full bg-pink-500/20 text-center text-xs font-semibold text-pink-200">
                        {index + 1}
                      </span>
                      <div className="flex-1">
                        <div className="font-medium text-white/90">{stop.name}</div>
                        {stop.code ? <div className="text-xs text-white/50">{stop.code}</div> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm text-white/60">
              {t.planner?.selectRouteHint ?? 'Select a route above to preview the stop sequence.'}
            </p>
          )}
        </div>

        {recentPlans.length > 0 && (
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6" data-testid="planner-recents">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
                {t.planner?.recentPlans ?? 'Recent plans'}
              </h3>
              <button
                type="button"
                onClick={handleClearRecents}
                className="text-xs font-semibold text-white/50 transition hover:text-white"
              >
                {t.planner?.clearRecent ?? 'Clear'}
              </button>
            </div>
            <ul className="space-y-3">
              {recentPlans.map((plan) => (
                <li key={plan.id}>
                  <button
                    type="button"
                    onClick={() => handleRecentPlanApply(plan)}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-pink-500/40 hover:bg-pink-500/10"
                  >
                    <div className="flex items-center justify-between text-sm text-white">
                      <span className="font-semibold">{plan.cityName}</span>
                      <span className="text-xs text-white/60">
                        {new Date(plan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-white/70">
                      {plan.origin.name}
                      <span className="mx-2 text-pink-400">→</span>
                      {plan.destination.name}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {favorites.length > 0 && (
          <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-6" data-testid="planner-favorites">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.3em] text-white/60">
                {t.planner?.savedPlans ?? 'Saved itineraries'}
              </h3>
            </div>
            <ul className="space-y-3">
              {favorites.map((favorite) => (
                <li key={favorite.id}>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-white">{favorite.routeLabel}</p>
                        <p className="text-xs text-white/60">
                          {favorite.cityName} · {favorite.origin.name}
                          <span className="mx-2 text-pink-400">→</span>
                          {favorite.destination.name}
                        </p>
                        <div className="flex flex-wrap gap-3 text-xs text-white/50">
                          {favorite.metadata?.fareEstimate != null ? (
                            <span>
                              Fare ~ {(favorite.metadata.currency === 'MYR' ? 'RM' : favorite.metadata.currency ?? 'RM')}{' '}
                              {favorite.metadata.fareEstimate.toFixed(2)}
                            </span>
                          ) : null}
                          {favorite.metadata?.frequencyMinutes ? (
                            <span>Every {favorite.metadata.frequencyMinutes} min</span>
                          ) : null}
                          {favorite.metadata?.walkingMinutes ? (
                            <span>{favorite.metadata.walkingMinutes} min walking</span>
                          ) : null}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 text-xs text-white/50">
                        <button
                          type="button"
                          onClick={() => handleApplyFavorite(favorite)}
                          className="rounded-full border border-pink-500/40 bg-pink-500/15 px-3 py-1 text-xs font-semibold text-pink-200 transition hover:border-pink-500/60 hover:text-pink-100"
                        >
                          {t.planner?.applySaved ?? 'Use plan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFavorite(favorite.id)}
                          className="rounded-full border border-white/10 px-3 py-1 text-xs text-white/60 transition hover:text-white"
                        >
                          {t.planner?.removeSaved ?? 'Remove'}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  )

  const panelScrollClass = 'max-h-[70vh] space-y-6 overflow-y-auto px-5 py-6 lg:max-h-none lg:flex-1 lg:overflow-y-auto lg:px-6 lg:py-8'

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-slate-950 text-white">
      <div
        className={`pointer-events-auto fixed inset-x-0 bottom-0 z-40 px-4 pb-5 pt-3 transition-transform duration-300 ease-out lg:static lg:z-30 lg:flex lg:h-full lg:w-[420px] lg:translate-y-0 lg:flex-shrink-0 lg:border-r lg:border-white/10 lg:px-0 lg:pb-0 lg:pt-0 ${panelOpen ? 'translate-y-0' : 'translate-y-[calc(100%-4.5rem)]'}`}
      >
        <div className="mx-auto h-1.5 w-12 rounded-full bg-white/20 lg:hidden" />
        <div className="mt-3 flex h-full flex-col overflow-hidden rounded-[2.2rem] border border-white/10 bg-slate-950/95 shadow-[0_30px_55px_rgba(15,23,42,0.6)] backdrop-blur lg:mt-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:shadow-none">
          {renderPanelContent(panelScrollClass)}
        </div>
      </div>

      <div className="relative flex-1">
        {showMap ? (
          <MiniRouteMap
            className="h-full w-full"
            originStop={originStop ?? undefined}
            destinationStop={destinationStop ?? undefined}
            routeStops={selectedRoute?.stops ?? []}
            routeSegments={selectedRoute?.segments ?? []}
            walkingSegments={selectedRoute?.walkingSegments ?? []}
            allStops={stops}
            isLoading={loading}
            refreshKey={mapRefreshKey}
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(236,72,153,0.18),transparent_55%)] lg:bg-[radial-gradient(circle_at_center_right,rgba(59,130,246,0.18),transparent_65%)]" />
      </div>
    </div>
  )
}
