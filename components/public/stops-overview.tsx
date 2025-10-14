"use client"
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from '@/lib/i18n/context'

type Stop = {
  id: number
  name: string
  code: string | null
  servingRoutes: string[]
  citySlug?: string
  cityName?: string
}

export function StopsOverview() {
  const { t } = useTranslation()
  const [cards, setCards] = useState<Stop[]>([])
  const [loading, setLoading] = useState(true)
  const featuredCitySlug = cards[0]?.citySlug ?? null
  const featuredCityName = cards[0]?.cityName ?? null

  useEffect(() => {
    async function fetchStops() {
      try {
        const citiesRes = await fetch('/api/cities')
        if (!citiesRes.ok) throw new Error(`Failed to fetch cities (${citiesRes.status})`)
        const citiesPayload = await citiesRes.json()
        const cityList =
          Array.isArray(citiesPayload) ? citiesPayload : Array.isArray(citiesPayload?.cities)
          ? citiesPayload.cities
          : Array.isArray(citiesPayload?.data?.cities)
          ? citiesPayload.data.cities
          : []

        if (!cityList?.length) {
          setCards([])
          return
        }

        const primaryCity = cityList[0]
        const stopsRes = await fetch(`/api/${primaryCity.slug}/stops`)
        if (!stopsRes.ok) throw new Error(`Failed to fetch stops (${stopsRes.status})`)
        const stopsPayload = await stopsRes.json()
        const stopsList =
          Array.isArray(stopsPayload) ? stopsPayload : Array.isArray(stopsPayload?.stops)
          ? stopsPayload.stops
          : Array.isArray(stopsPayload?.data?.stops)
          ? stopsPayload.data.stops
          : []

        const normalizedStops: Stop[] = []
        for (const stop of stopsList) {
          if (normalizedStops.length >= 6) break
          const idCandidate = stop.id ?? stop.stop_id ?? stop.stopId ?? stop.stop_code ?? null
          const numericId = typeof idCandidate === 'number' ? idCandidate : Number(String(idCandidate).replace(/\D+/g, ''))
          if (!Number.isFinite(numericId) || numericId <= 0) continue

          normalizedStops.push({
            id: numericId,
            name: stop.name ?? '',
            code: stop.code ?? stop.stop_code ?? null,
            servingRoutes: Array.isArray(stop.servingRoutes)
              ? stop.servingRoutes
              : Array.isArray(stop.routes)
              ? stop.routes
              : [],
            citySlug: primaryCity.slug,
            cityName: primaryCity.name,
          })
        }

        setCards(normalizedStops)
      } catch (error) {
        console.error('Failed to fetch stops:', error)
      } finally {
        setLoading(false)
      }
    }
    
    fetchStops()
  }, [])

  if (loading) {
    return (
      <section className="surface-card space-y-6 p-6 sm:p-8">
        <div className="text-center text-white/60">{t.common.loading}</div>
      </section>
    )
  }

  return (
    <section className="surface-card space-y-6 p-6 sm:p-8">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="inline-flex items-center gap-2 rounded-full border border-pink-500/20 bg-pink-500/10 px-3 py-1 text-[11px] uppercase tracking-[0.35em] text-pink-300"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pink-500" />
            {t.stops.title}
          </motion.p>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {t.stops.title}
            {featuredCityName ? ` · ${featuredCityName}` : ''}
          </h2>
          <p className="max-w-2xl text-sm text-white/65 sm:text-base">
            {featuredCityName ? `${t.stops.popularStops} ${featuredCityName}.` : 'Major stops and interchange locations with available routes. Updated with current operational data.'}
          </p>
        </div>
        {featuredCitySlug ? (
          <Link
            href={`/cities/${featuredCitySlug}`}
            className="hidden items-center gap-2 rounded-full border border-pink-500/20 bg-pink-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.35em] text-pink-300 transition hover:border-pink-500/40 hover:bg-pink-500/20 sm:inline-flex"
          >
            {t.stops.viewAllStops ?? 'View All'}
          </Link>
        ) : null}
      </header>

      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
        {cards.length ? cards.map((stop, index) => (
          <motion.div
            key={stop.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            whileHover={{ scale: 1.02 }}
          >
            <Link
              href={stop.citySlug ? `/cities/${stop.citySlug}/stops/${stop.id}` : `/stops/${stop.id}`}
              className="group relative flex min-w-[220px] snap-start flex-col gap-3 rounded-3xl border border-pink-500/20 bg-white/5 p-5 transition hover:border-pink-500/40 hover:bg-pink-500/5"
            >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--brand)]/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-[var(--brand)]">
                  {stop.code ?? 'STOP'}
                </span>
                <span className="text-lg font-semibold text-white/90">{stop.name}</span>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.35em] text-white/55 transition group-hover:border-[var(--brand)]/40 group-hover:text-[var(--brand)]">
                Lihat
              </span>
            </div>
            {stop.cityName ? (
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">{stop.cityName}</p>
            ) : null}
            <p className="text-xs text-white/60">
              {(stop.servingRoutes.slice(0, 3) || []).join(', ') || 'Tiada laluan tersenarai'}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-white/55">
              {(stop.servingRoutes.slice(0, 4) || []).map((route: string) => (
                <span key={route} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1">
                  <span className="block h-1 w-6 rounded-full bg-[var(--accent)]/40" />
                  {route}
                </span>
              ))}
            </div>
            <span className="absolute -right-4 bottom-6 h-16 w-16 rounded-full border border-pink-500/35 opacity-0 transition group-hover:opacity-100" />
            </Link>
          </motion.div>
        )) : (
          <div className="sm:col-span-2 lg:col-span-3 rounded-3xl border border-white/10 bg-white/5 p-5 text-center text-sm text-white/60">
            {t.stops.noStops}
          </div>
        )}
      </div>
    </section>
  )
}
