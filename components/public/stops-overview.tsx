"use client"
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { useTranslation } from '@/lib/i18n/context'
import { useCity } from '@/lib/context/city-context'
import { deriveNumericStopId, cleanStopCode } from '@/lib/utils/stop-id'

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
  const { currentCity, currentCitySlug, loading: citiesLoading } = useCity()
  const [cards, setCards] = useState<Stop[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!currentCitySlug) {
      setCards([])
      setLoading(citiesLoading)
      return
    }

    async function fetchStops() {
      try {
        setLoading(true)
        const res = await fetch(`/api/${currentCitySlug}/stops`)
        if (!res.ok) throw new Error(`Failed to fetch stops (${res.status})`)
        const payload = await res.json()
        const stopsList =
          Array.isArray(payload) ? payload : Array.isArray(payload?.stops)
          ? payload.stops
          : Array.isArray(payload?.data?.stops)
          ? payload.data.stops
          : []

        const normalizedStops: Stop[] = []
        for (const stop of stopsList) {
          if (normalizedStops.length >= 6) break
          const idCandidate = stop.id ?? stop.stop_id ?? stop.stopId ?? stop.stop_code ?? null
          const numericId = deriveNumericStopId(idCandidate)
          if (!Number.isFinite(numericId)) continue

          normalizedStops.push({
            id: numericId,
            name: stop.name ?? '',
            code: cleanStopCode(stop.code ?? stop.stop_code ?? null),
            servingRoutes: Array.isArray(stop.servingRoutes)
              ? stop.servingRoutes
              : Array.isArray(stop.routes)
              ? stop.routes
              : [],
            citySlug: currentCitySlug ?? undefined,
            cityName: currentCity?.name ?? undefined,
          })
        }

        setCards(normalizedStops)
      } catch (error) {
        console.error('Failed to fetch stops:', error)
        setCards([])
      } finally {
        setLoading(false)
      }
    }

    void fetchStops()
  }, [currentCity, currentCitySlug, citiesLoading])

  const featuredCitySlug = currentCitySlug ?? cards[0]?.citySlug ?? null
  const featuredCityName = currentCity?.name ?? cards[0]?.cityName ?? null

  if (loading) {
    return (
      <section className="rounded-[2.5rem] border border-white/5 bg-slate-900/60 p-10 text-center text-white/60 backdrop-blur">
        {t.common.loading}
      </section>
    )
  }

  return (
    <section className="rounded-[2.5rem] border border-white/5 bg-gradient-to-br from-slate-900/80 via-slate-950/90 to-slate-900/75 p-10 shadow-[0_30px_60px_rgba(15,23,42,0.45)] backdrop-blur">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3 text-white">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="inline-flex items-center gap-2 rounded-full border border-pink-400/30 bg-pink-500/15 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-pink-200"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pink-400" />
            {t.stops.title}
          </motion.p>
          <h2 className="text-3xl font-semibold sm:text-[2.2rem]">
            {t.stops.title}
            {featuredCityName ? ` · ${featuredCityName}` : ''}
          </h2>
          <p className="max-w-2xl text-sm text-white/65 sm:text-base">
            {featuredCityName
              ? `${t.stops.popularStops} ${featuredCityName}.`
              : 'Lokasi hentian utama, titik pertukaran dan laluan sokongan untuk perjalanan yang lebih lancar.'}
          </p>
        </div>
        {featuredCitySlug ? (
          <Link
            href={`/cities/${featuredCitySlug}`}
            className="hidden items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70 transition hover:border-white/40 hover:text-white sm:inline-flex"
          >
            {t.stops.viewAllStops ?? 'View All'}
          </Link>
        ) : null}
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.length ? (
          cards.map((stop, index) => (
            <motion.div
              key={stop.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
            >
              <Link
                href={stop.citySlug ? `/cities/${stop.citySlug}/stops/${stop.id}` : `/stops/${stop.id}`}
                className="group relative flex flex-col gap-4 rounded-[1.8rem] border border-white/10 bg-white/6 p-6 transition hover:border-pink-400/35 hover:bg-pink-500/10"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70">
                      {stop.code ?? 'STOP'}
                    </span>
                    <h3 className="mt-3 text-lg font-semibold text-white">{stop.name}</h3>
                  </div>
                  <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.35em] text-white/60 transition group-hover:border-white/35 group-hover:text-white">
                    Lihat
                  </span>
                </div>
                {stop.cityName ? (
                  <p className="text-[11px] uppercase tracking-[0.3em] text-white/45">{stop.cityName}</p>
                ) : null}
                <p className="text-sm text-white/70">
                  {(stop.servingRoutes.slice(0, 3) || []).join(', ') || 'Tiada laluan tersenarai'}
                </p>
                <div className="flex flex-wrap gap-2 text-[11px] text-white/60">
                  {(stop.servingRoutes.slice(0, 4) || []).map((route) => (
                    <span key={route} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-2.5 py-1">
                      <span className="h-1.5 w-6 rounded-full bg-gradient-to-r from-pink-500/60 to-rose-400/60" />
                      {route}
                    </span>
                  ))}
                </div>
              </Link>
            </motion.div>
          ))
        ) : (
          <div className="rounded-[1.8rem] border border-white/10 bg-white/5 p-6 text-center text-sm text-white/60">
            {t.stops.noStops}
          </div>
        )}
      </div>
    </section>
  )
}
