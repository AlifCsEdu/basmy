"use client"

import Link from "next/link"
import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { AnimatePresence, motion } from "framer-motion"

import { useTranslation } from "@/lib/i18n/context"

const MiniRouteMap = dynamic(() => import("@/components/public/mini-route-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-48 w-full items-center justify-center rounded-3xl border border-pink-500/20 bg-gradient-to-br from-slate-950 to-slate-900 text-xs text-white/60">
      Loading map...
    </div>
  ),
})

type City = {
  id: number
  slug: string
  name: string
}

type StopOption = {
  id: number
  name: string
  code?: string | null
  latitude?: number | null
  longitude?: number | null
  routes?: string[]
}

type JourneyDirectPlan = {
  id: string
  minutes: number
  route: {
    code: string
    directionName?: string | null
  }
  originStop: StopOption
  destinationStop: StopOption
  intermediateStops?: number
  stops?: { name: string }[]
}

type JourneyTransferSegment = {
  route: {
    code: string
    directionName?: string | null
  }
  fromStop: StopOption
  toStop: StopOption
  minutes: number
  stops?: { name: string }[]
}

type JourneyTransferPlan = {
  id: string
  totalMinutes: number
  transferStop: StopOption
  segments: JourneyTransferSegment[]
}

type PlannerApiResponse = {
  direct: JourneyDirectPlan[]
  transfer: JourneyTransferPlan[]
}

type PlannerSelectOption = {
  value: string
  label: string
}

const mapLoadingDelay = 140

export function JourneyPlannerPreview() {
  const { t } = useTranslation()

  const [cities, setCities] = useState<City[]>([])
  const [isLoadingCities, setIsLoadingCities] = useState(true)
  const [citySlug, setCitySlug] = useState<string>("")
  const [stops, setStops] = useState<StopOption[]>([])
  const [originStopId, setOriginStopId] = useState<string>("")
  const [destinationStopId, setDestinationStopId] = useState<string>("")
  const [directPlans, setDirectPlans] = useState<JourneyDirectPlan[]>([])
  const [transferPlans, setTransferPlans] = useState<JourneyTransferPlan[]>([])
  const [loading, setLoading] = useState(false)
  const [isLoadingResults, setIsLoadingResults] = useState(false)
  const [error, setError] = useState<string>("")
  const [showResults, setShowResults] = useState(false)

  const initialisedRef = useRef(false)
  const mountedRef = useRef(false)
  const storageKey = "planner:lastSelection"

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const persistSelections = useCallback(
    (nextCity: string, nextOrigin: string, nextDestination: string) => {
      try {
        window.localStorage.setItem(
          storageKey,
          JSON.stringify({ citySlug: nextCity, originStopId: nextOrigin, destinationStopId: nextDestination })
        )
      } catch (error) {
        console.warn("[JourneyPlannerPreview] Failed to persist selection", error)
      }
    },
    []
  )

  useEffect(() => {
    if (initialisedRef.current) return
    initialisedRef.current = true
    try {
      const savedRaw = typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as Partial<{ citySlug: string; originStopId: string; destinationStopId: string }>
        if (saved.citySlug) setCitySlug(saved.citySlug)
        if (saved.originStopId) setOriginStopId(saved.originStopId)
        if (saved.destinationStopId) setDestinationStopId(saved.destinationStopId)
      }
    } catch (error) {
      console.warn("[JourneyPlannerPreview] Failed to restore selection", error)
    }
  }, [])

  useEffect(() => {
    async function fetchCities(signal: AbortSignal) {
      try {
        const response = await fetch("/api/cities", { signal })
        if (!response.ok) {
          throw new Error("Failed to load cities")
        }
        const payload = await response.json()
        const data = (payload as any)?.data ?? payload
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.cities)
            ? data.cities
            : []
        const options: City[] = list.map((city: any) => ({
          id: city.id,
          slug: city.slug,
          name: city.name,
        }))
        if (!mountedRef.current) return
        flushSync(() => {
          setCities(options)
        })

        if (!citySlug && options.length) {
          const defaultSlug = options[0].slug
          setCitySlug(defaultSlug)
          persistSelections(defaultSlug, "", "")
        }
      } catch (err) {
        console.error("[JourneyPlannerPreview] Failed to fetch cities", err)
      } finally {
        if (mountedRef.current) {
          setIsLoadingCities(false)
        }
      }
    }

    const controller = new AbortController()
    fetchCities(controller.signal).catch((err) => console.error(err))
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    async function fetchStops(signal: AbortSignal) {
      if (!citySlug) {
        setStops([])
        setOriginStopId("")
        setDestinationStopId("")
        setShowResults(false)
        setError("")
        return
      }
      try {
        setIsLoadingResults(true)
        setShowResults(false)
        setError("")
        const response = await fetch(`/api/${citySlug}/stops`, { signal })
        if (!response.ok) {
          throw new Error("Failed to load stops")
        }
        const payload = await response.json()
        const data = (payload as any)?.data ?? payload
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.stops)
            ? data.stops
            : []
        const options: StopOption[] = list.map((stop: any) => ({
          id: stop.id,
          name: stop.name,
          code: stop.code,
          latitude: stop.latitude ?? null,
          longitude: stop.longitude ?? null,
          routes: Array.isArray(stop.routes) ? stop.routes : [],
        }))
        if (!mountedRef.current) return
        flushSync(() => {
          setStops(options)
        })

        if (options.length) {
          const nextOriginId = originStopId && options.some((stop) => String(stop.id) === originStopId)
            ? originStopId
            : String(options[0].id)
          const nextDestinationCandidate = options.find((stop) => String(stop.id) !== nextOriginId)
          const nextDestinationId = nextDestinationCandidate ? String(nextDestinationCandidate.id) : ""
          setOriginStopId(nextOriginId)
          setDestinationStopId(nextDestinationId)
          persistSelections(citySlug, nextOriginId, nextDestinationId)
        } else {
          setOriginStopId("")
          setDestinationStopId("")
          persistSelections(citySlug, "", "")
        }
      } catch (err) {
        console.error("[JourneyPlannerPreview] Failed to fetch stops", err)
        if (mountedRef.current) {
          setStops([])
          setOriginStopId("")
          setDestinationStopId("")
          persistSelections(citySlug, "", "")
        }
      } finally {
        if (mountedRef.current) {
          setIsLoadingResults(false)
        }
      }
    }

    const controller = new AbortController()
    fetchStops(controller.signal).catch((err) => console.error(err))
    return () => controller.abort()
  }, [citySlug, originStopId, persistSelections])

  const originStop = useMemo(() => stops.find((stop) => String(stop.id) === originStopId) ?? null, [originStopId, stops])
  const destinationStop = useMemo(
    () => stops.find((stop) => String(stop.id) === destinationStopId) ?? null,
    [destinationStopId, stops]
  )

  const stopOptions = useMemo<PlannerSelectOption[]>(
    () =>
      stops.map((stop) => ({
        value: String(stop.id),
        label: stop.name,
      })),
    [stops]
  )

  const plannerErrors = useMemo(() => {
    const dictionary = (t.planner.error ?? {}) as Record<string, string>
    return {
      selectAll: dictionary.selectAll ?? "Please select city and origin/destination stops.",
      mustDiffer: dictionary.mustDiffer ?? "Origin and destination stops must differ.",
      generic: dictionary.generic ?? "Failed to load suggestions. Please try again later.",
    }
  }, [t])

  const plannerCopy = t.planner as Record<string, unknown>
  const getCopy = useCallback(
    (key: string, fallback: string) => {
      const value = plannerCopy[key]
      return typeof value === "string" ? value : fallback
    },
    [plannerCopy]
  )

  const mapLabels = useMemo(() => {
    return {
      setOrigin: getCopy("mapSetOrigin", "Set as origin"),
      setDestination: getCopy("mapSetDestination", "Set as destination"),
      viewStop: getCopy("mapViewStop", "View stop page"),
      routesHeading: getCopy("mapRoutesServingHere", "Routes serving this stop"),
      routesEmpty: getCopy("mapNoRoutesAtStop", "No routes recorded for this stop yet."),
      copyStopCode: getCopy("mapCopyStopCode", "Copy stop code"),
      copied: getCopy("mapCopied", "Copied!"),
    }
  }, [getCopy])

  const hourToken = getCopy("hourShort", "h")
  const suggestedRoutesLabel = getCopy("suggestedRoutes", "Suggested routes") 

  const handleSetOriginFromMap = useCallback(
    (stopId: number) => {
      const nextOrigin = String(stopId)
      flushSync(() => {
        setOriginStopId(nextOrigin)
      }) 
      if (nextOrigin === destinationStopId) {
        const fallback = stops.find((candidate) => String(candidate.id) !== nextOrigin)
        if (fallback) {
          const nextDestination = String(fallback.id)
          setDestinationStopId(nextDestination)
          persistSelections(citySlug, nextOrigin, nextDestination)
          return
        }
      }
      persistSelections(citySlug, nextOrigin, destinationStopId)
    },
    [citySlug, destinationStopId, persistSelections, stops]
  )

  const handleSetDestinationFromMap = useCallback(
    (stopId: number) => {
      const nextDestination = String(stopId)
      flushSync(() => {
        setDestinationStopId(nextDestination)
      })
      if (nextDestination === originStopId) {
        const fallback = stops.find((candidate) => String(candidate.id) !== nextDestination)
        if (fallback) {
          const nextOrigin = String(fallback.id)
          setOriginStopId(nextOrigin)
          persistSelections(citySlug, nextOrigin, nextDestination)
          return
        }
      }
      persistSelections(citySlug, originStopId, nextDestination)
    },
    [citySlug, originStopId, persistSelections, stops]
  )

  const formDisabled = !citySlug || !originStopId || !destinationStopId || originStopId === destinationStopId

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!citySlug || !originStopId || !destinationStopId) {
      setError(plannerErrors.selectAll)
      return
    }

    if (originStopId === destinationStopId) {
      setError(plannerErrors.mustDiffer)
      return
    }

    setError("")
    setLoading(true)
    setIsLoadingResults(true)

    try {
      const originNumericId = Number(originStopId)
      const destinationNumericId = Number(destinationStopId)

      if (!Number.isFinite(originNumericId) || !Number.isFinite(destinationNumericId)) {
        throw new Error('Invalid stop identifiers')
      }

      const response = await fetch(`/api/${citySlug}/journey-planner`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          originStopId: originNumericId,
          destinationStopId: destinationNumericId,
        }),
      })

      if (!response.ok) {
        throw new Error(`Planner request failed with status ${response.status}`)
      }

      const payload = await response.json()
      const data = (payload as any)?.data ?? payload
      const journey = (data as any)?.journey ?? data
      if (!mountedRef.current) return

      setDirectPlans(Array.isArray(journey?.direct) ? journey.direct : [])
      setTransferPlans(Array.isArray(journey?.transfer) ? journey.transfer : [])
      setShowResults(true)
      persistSelections(citySlug, String(originNumericId), String(destinationNumericId))

      window.setTimeout(() => {
        if (!mountedRef.current) return
        const resultsAnchor = document.getElementById("planner-results-anchor")
        if (resultsAnchor) {
          if (!resultsAnchor.hasAttribute("tabindex")) {
            resultsAnchor.setAttribute("tabindex", "-1")
          }
          resultsAnchor.focus({ preventScroll: true })
          resultsAnchor.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      }, mapLoadingDelay)
    } catch (err) {
      console.error("[JourneyPlannerPreview] Failed to fetch planner results", err)
      if (mountedRef.current) {
        setError(plannerErrors.generic)
        setDirectPlans([])
        setTransferPlans([])
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false)
        setIsLoadingResults(false)
      }
    }
  }

  const formatMinutes = useCallback(
    (minutes: number) => {
      if (minutes <= 0) return `0 ${t.planner.min}`
      if (minutes < 60) return `${minutes} ${t.planner.min}`
      const hours = Math.floor(minutes / 60)
      const remainder = minutes % 60
      if (remainder === 0) return `${hours}${hourToken}`
      return `${hours}${hourToken} ${remainder}${t.planner.min}`
    },
    [hourToken, t.planner]
  )

  const pluralize = useCallback(
    (count: number, singular: string, plural: string) => {
      return count === 1 ? singular : plural
    },
    []
  )

  const stopSingular = t.planner.stopSingular ?? "stop"
  const stopPlural = t.planner.stopPlural ?? "stops"
  const segmentSingular = t.planner.segmentSingular ?? "segment"
  const segmentPlural = t.planner.segmentPlural ?? "segments"
  const intermediateStopSingular = t.planner.intermediateStopSingular ?? "intermediate stop"
  const intermediateStopPlural = t.planner.intermediateStopPlural ?? "intermediate stops"

  const renderDirectMeta = (plan: JourneyDirectPlan) => {
    const intermediate = plan.intermediateStops ?? plan.stops?.length ?? 0
    return (
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs uppercase tracking-[0.28em] text-white/60">
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-200">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M2.5 10a1 1 0 0 1 1-1H9V5.5a1 1 0 0 1 1.707-.707l5.5 5.5a1 1 0 0 1 0 1.414l-5.5 5.5A1 1 0 0 1 9 16.5V12H3.5a1 1 0 0 1-1-1Z" />
          </svg>
          <span>
            {plan.minutes} {t.planner.min}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/50">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M6.28 2.22a.75.75 0 0 1 1.06 0L10 4.94l2.66-2.72a .75.75 0 1 1 1.08 1.04L11.06 6l2.68 2.68a .75.75 0 0 1-1.08 1.04L10 7.06l-2.66 2.66a .75.75 0 0 1-1.08-1.04L8.94 6 6.28 3.34a .75.75 0 0 1 0-1.12Z" />
          </svg>
          <span>1 {segmentSingular}</span>
        </span>
        {intermediate > 0 ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/50">
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 2a8 8 0 1 0 8 8 8.01 8.01 0 0 0-8-8Zm1 12.5a1 1 0 0 1-2 0V10a1 1 0 0 1 .553-.894l3-1.5a1 1 0 1 1 .894 1.788L11 10.382Z" />
            </svg>
            <span>
              +{intermediate} {pluralize(intermediate, intermediateStopSingular, intermediateStopPlural)}
            </span>
          </span>
        ) : null}
      </div>
    )
  }

  const renderTransferMeta = (plan: JourneyTransferPlan) => {
    const segments = plan.segments
    const totalStops = segments.reduce((acc, segment) => acc + (segment.stops?.length ?? 0), 0)
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
        <span className="inline-flex items-center gap-1 rounded-full border border-blue-400/40 bg-blue-400/10 px-3 py-1 font-semibold text-blue-200">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5 2a1 1 0 0 1 .894.553L9.118 10H14a1 1 0 0 1 .857 1.515l-3 5A1 1 0 0 1 11 17H5a1 1 0 0 1-.894-1.447l3-6A1 1 0 0 1 7 9h2.382L6.894 3.447A1 1 0 0 1 7.8 2h-2.8Z" />
          </svg>
          <span>
            {segments.length} {pluralize(segments.length, segmentSingular, segmentPlural)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-semibold text-white/60">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm.75 3.5a.75.75 0 0 0-1.5 0V10c0 .2.08.39.22.53l2.5 2.5a.75.75 0 0 0 1.06-1.06l-2.28-2.28V6.5Z" />
          </svg>
          <span>
            {totalStops} {pluralize(totalStops, stopSingular, stopPlural)}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/40 bg-pink-400/10 px-3 py-1 font-semibold text-pink-200">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 2a8 8 0 1 0 8 8 8.01 8.01 0 0 0-8-8Zm.75 4.5a.75.75 0 0 0-1.5 0v4.19l-2.28 2.28a.75.75 0 1 0 1.06 1.06l2.5-2.5a.75.75 0 0 0 .22-.53V6.5Z" />
          </svg>
          <span>{formatMinutes(plan.totalMinutes)}</span>
        </span>
      </div>
    )
  }

  const cityStatusId = "planner-city-status"

  return (
    <section className="relative overflow-hidden rounded-[3rem] border border-white/10 bg-gradient-to-b from-slate-950 via-slate-900 to-black px-4 py-12 shadow-2xl ring-1 ring-white/5 sm:px-6 sm:py-16 lg:px-10 lg:py-20">
      <div className="pointer-events-none absolute -left-48 top-0 h-96 w-96 rounded-full bg-pink-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -right-48 bottom-0 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-10 lg:flex-row lg:items-start lg:gap-14">
        <div className="flex-1 space-y-10">
          <motion.header
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-pink-500/40 bg-pink-500/15 px-4 py-2 text-xs font-semibold uppercase tracking-[0.35em] text-pink-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-pink-400" />
              {t.planner.quickPlanner}
            </div>
            <h2 className="text-balance text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
              {t.planner.title}
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
              {t.planner.subtitle}
            </p>
          </motion.header>

          <form
            onSubmit={handleSubmit}
            className="w-full max-w-4xl space-y-6 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-6 shadow-2xl backdrop-blur sm:p-8"
            aria-describedby={error ? "planner-error" : undefined}
          >
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
              <div className="space-y-3">
                <label htmlFor="city-select" className="block text-sm font-semibold text-white">
                  <span className="text-pink-400">1.</span> {t.planner.step1.replace("1. ", "")}
                </label>
                <select
                  id="city-select"
                  value={citySlug}
                  onChange={(event) => setCitySlug(event.target.value)}
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30"
                  aria-describedby={cityStatusId}
                  aria-busy={isLoadingCities ? "true" : "false"}
                >
                  <option value="" disabled className="bg-slate-900 text-white/70">
                    {isLoadingCities ? t.common.loading : t.planner.city}
                  </option>
                  {cities.map((city) => (
                    <option key={city.id} value={city.slug} className="bg-slate-900 text-white">
                      {city.name}
                    </option>
                  ))}
                </select>
                <span id={cityStatusId} className="sr-only" aria-live="polite">
                  {isLoadingCities
                    ? t.common.loading
                    : cities.length
                      ? getCopy("cityLoaded", "City list ready")
                      : t.planner.noStops}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-3">
                  <label htmlFor="origin-select" className="block text-sm font-semibold text-white">
                    <span className="text-pink-400">2.</span> {t.planner.step2.replace("2. ", "")}
                  </label>
                  <select
                    id="origin-select"
                    value={originStopId}
                    onChange={(event) => setOriginStopId(event.target.value)}
                    disabled={!stopOptions.length}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-busy={isLoadingResults ? "true" : "false"}
                  >
                    <option value="" className="bg-slate-900 text-white">
                      {t.planner.noStops}
                    </option>
                    {stopOptions.map((option) => (
                      <option key={option.value} value={option.value} className="bg-slate-900 text-white">
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-3">
                  <label htmlFor="destination-select" className="block text-sm font-semibold text-white">
                    <span className="text-pink-400">3.</span> {t.planner.step3.replace("3. ", "")}
                  </label>
                  <select
                    id="destination-select"
                    value={destinationStopId}
                    onChange={(event) => setDestinationStopId(event.target.value)}
                    disabled={!stopOptions.length}
                    className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-busy={isLoadingResults ? "true" : "false"}
                  >
                    <option value="" className="bg-slate-900 text-white">
                      {t.planner.noStops}
                    </option>
                    {stopOptions
                      .filter((option) => option.value !== originStopId)
                      .map((option) => (
                        <option key={option.value} value={option.value} className="bg-slate-900 text-white">
                          {option.label}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={formDisabled || loading}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-8 py-3.5 text-sm font-semibold text-white shadow-lg shadow-pink-500/25 transition hover:shadow-xl hover:shadow-pink-500/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                aria-live="polite"
                aria-busy={loading ? "true" : "false"}
              >
                {loading ? (
                  <>
                    <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    {t.planner.planning}
                  </>
                ) : (
                  <>
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    {t.planner.searchRoutes}
                  </>
                )}
              </button>
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white/90 transition hover:border-pink-500/60 hover:bg-pink-500/10"
              >
                {t.planner.fullPlanner}
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>

            {error && (
              <div id="planner-error" role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
                <div className="flex items-start gap-3">
                  <svg className="mt-0.5 h-5 w-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>{error}</span>
                </div>
              </div>
            )}
          </form>

          <AnimatePresence mode="wait">
            {isLoadingResults && (
              <motion.div
                key="planner-skeleton"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/80 to-slate-950/80 p-6 shadow-2xl backdrop-blur sm:p-8"
              >
                <div className="flex items-center justify-between">
                  <div className="h-5 w-36 rounded-full bg-white/10" />
                  <div className="h-5 w-20 rounded-full bg-white/10" />
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  {[...Array(4)].map((_, index) => (
                    <div key={index} className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/60 p-5">
                      <div className="flex justify-between">
                        <div className="h-4 w-24 rounded-full bg-white/10" />
                        <div className="h-4 w-12 rounded-full bg-emerald-400/20" />
                      </div>
                      <div className="space-y-2">
                        {[...Array(3)].map((__, inner) => (
                          <div key={inner} className="h-3 w-full rounded-full bg-white/5" />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {showResults && !isLoadingResults && (
              <motion.div
                key="planner-results"
                id="planner-results-anchor"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -24 }}
                transition={{ duration: 0.35 }}
                className="space-y-6 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-6 shadow-2xl backdrop-blur sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h3 className="text-lg font-bold text-white sm:text-xl">{suggestedRoutesLabel}</h3>
                  <div className="rounded-full border border-pink-500/30 bg-pink-500/10 px-4 py-1.5 text-xs font-semibold text-pink-300">
                    {directPlans.length + transferPlans.length} {t.planner.options}
                  </div>
                </div>

                <div className="grid gap-6 xl:grid-cols-2">
                  {directPlans.length > 0 && (
                    <div
                      data-testid="planner-direct-results"
                      className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold uppercase tracking-[0.35em] text-emerald-200">{t.planner.directRoutes}</h4>
                        <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100">
                          {directPlans.length}
                        </span>
                      </div>
                      <ul className="space-y-3">
                        {directPlans.map((plan, index) => (
                          <motion.li
                            key={`${plan.route.code}-${index}`}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            whileHover={{ scale: 1.02 }}
                            className="rounded-2xl border border-white/10 bg-slate-950/60 p-4 transition hover:border-emerald-500/40 hover:bg-slate-900/60"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div className="flex items-center gap-2">
                                <span className="text-lg font-bold text-white">{plan.route.code}</span>
                                {plan.route.directionName && (
                                  <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.4em] text-white/70">
                                    {plan.route.directionName}
                                  </span>
                                )}
                              </div>
                              <span className="text-sm font-semibold text-emerald-300">
                                {plan.minutes} {t.planner.min}
                              </span>
                            </div>
                            <p className="mt-2 text-sm text-white/70">
                              {plan.originStop.name}
                              <span className="mx-2 text-pink-400">→</span>
                              {plan.destinationStop.name}
                            </p>
                            {renderDirectMeta(plan)}
                          </motion.li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {transferPlans.length > 0 && (
                    <div className="space-y-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-5">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold uppercase tracking-[0.35em] text-sky-200">{t.planner.transferRoutes}</h4>
                        <span className="rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-100">
                          {transferPlans.length}
                        </span>
                      </div>
                      <ul className="space-y-4">
                        {transferPlans.map((plan, index) => (
                          <motion.li
                            key={plan.id ?? index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: (directPlans.length + index) * 0.1 }}
                            whileHover={{ scale: 1.02 }}
                            className="space-y-3 rounded-2xl border border-white/10 bg-slate-950/60 p-4 transition hover:border-blue-500/40 hover:bg-slate-900/60"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold uppercase tracking-[0.35em] text-white/60">
                                {t.planner.transferAt} {plan.transferStop.name}
                              </span>
                              <span className="text-sm font-semibold text-blue-300">
                                {plan.totalMinutes} {t.planner.min}
                              </span>
                            </div>
                            {renderTransferMeta(plan)}
                            <ol className="space-y-2">
                              {plan.segments.map((segment, segmentIndex) => (
                                <li key={segmentIndex} className="flex items-start gap-3">
                                  <span className="mt-1 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full border border-pink-500/30 bg-pink-500/10 text-xs font-bold text-pink-300">
                                    {segmentIndex + 1}
                                  </span>
                                  <div className="flex-1 space-y-1 text-sm">
                                    <div className="flex items-center gap-2">
                                      <span className="font-semibold text-white">{segment.route.code}</span>
                                      {segment.route.directionName && (
                                        <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.4em] text-white/70">
                                          {segment.route.directionName}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-white/65">
                                      {segment.fromStop.name}
                                      <span className="mx-2 text-pink-400">→</span>
                                      {segment.toStop.name}
                                    </p>
                                    {segment.stops && segment.stops.length > 0 && (
                                      <p className="text-xs text-white/45">
                                        {segment.stops.length} {pluralize(segment.stops.length, stopSingular, stopPlural)}
                                      </p>
                                    )}
                                  </div>
                                </li>
                              ))}
                            </ol>
                          </motion.li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {!directPlans.length && !transferPlans.length && (
                    <div className="col-span-full rounded-2xl border border-white/10 bg-slate-950/60 p-8 text-center text-white/50">
                      {t.planner.noRoutesFound}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <aside className="w-full space-y-6 lg:w-[26rem] xl:w-[28rem]">
          <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-6 shadow-2xl backdrop-blur sm:p-8">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.4em] text-white/60">{t.planner.routeMap}</h3>
              <div className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white/50">
                {t.planner.preview}
              </div>
            </div>
            <MiniRouteMap
              origin={
                originStop
                  ? {
                      id: originStop.id,
                      name: originStop.name,
                      code: originStop.code ?? undefined,
                      latitude: originStop.latitude ?? null,
                      longitude: originStop.longitude ?? null,
                      routes: originStop.routes ?? [],
                    }
                  : undefined
              }
              destination={
                destinationStop
                  ? {
                      id: destinationStop.id,
                      name: destinationStop.name,
                      code: destinationStop.code ?? undefined,
                      latitude: destinationStop.latitude ?? null,
                      longitude: destinationStop.longitude ?? null,
                      routes: destinationStop.routes ?? [],
                    }
                  : undefined
              }
              allStops={stops}
              isLoading={isLoadingResults}
              onSelectOrigin={handleSetOriginFromMap}
              onSelectDestination={handleSetDestinationFromMap}
              labels={mapLabels}
              citySlug={citySlug}
              className="w-full rounded-2xl border border-white/10 bg-slate-950/60 aspect-[3/5] min-h-[360px]"
            />
          </div>
        </aside>
      </div>
    </section>
  )
}


