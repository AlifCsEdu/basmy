import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCities, fetchStop, fetchRoutesServingStop, fetchNearbyStops, fetchStopDepartures } from '@/lib/data/fetchers'
import { deriveNumericStopId, deriveStopKey, cleanStopCode } from '@/lib/utils/stop-id'

interface Params {
  stopId: string
}

const FALLBACK_SERVICE_SPAN = { first: '06:00', last: '22:00' }
const FALLBACK_FREQUENCY_MINUTES = 20

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { stopId: rawStopId } = await params
  const stopId = Number.parseInt(rawStopId, 10)
  if (Number.isNaN(stopId)) {
    return { title: 'Hentian tidak dijumpai — Bas.my' }
  }
  const { data: cities } = await fetchCities()
  for (const c of cities) {
    const { stop } = await fetchStop(c.slug, stopId)
    const s = stop
    if (s) {
      return {
        title: `${s.name} · Bas.my`,
        description: `Jadual, laluan dan hentian berdekatan untuk ${s.name}.`,
      }
    }
  }
  return { title: 'Hentian tidak dijumpai — Bas.my' }
}

export default async function StopPage({ params }: { params: Promise<Params> }) {
  const { stopId: rawStopId } = await params
  const stopId = Number.parseInt(rawStopId, 10)
  if (Number.isNaN(stopId)) {
    notFound()
  }
  const { data: cities } = await fetchCities()
  let citySlug: string | null = null
  let cityName: string | null = null
  let stopData: { id: number; name: string; latitude: number; longitude: number; code?: string | null } | null = null
  for (const c of cities) {
    const { stop } = await fetchStop(c.slug, stopId)
    const s = stop
    if (s) {
      citySlug = c.slug
      cityName = c.name
      stopData = {
        id: stopId,
        name: s.name,
        latitude: s.latitude,
        longitude: s.longitude,
        code: cleanStopCode((s as any).code ?? s.stop_id ?? null),
      }
      break
    }
  }
  if (!citySlug || !stopData) notFound()

  const [{ data: servingRoutes }, { data: nearbyStops }, { data: stopDepartures }] = await Promise.all([
    fetchRoutesServingStop(citySlug!, stopId),
    fetchNearbyStops(citySlug!, stopId, 8),
    fetchStopDepartures(citySlug!, stopId, 5),
  ])

  const enrichedRoutes = servingRoutes.flatMap((r) =>
    r.directions.map((d) => ({
      code: r.route_code,
      directionId: d === 'inbound' ? 1 : 2,
      directionName: d,
      sequence: r.sequences.find((x) => x.direction === d)?.sequence ?? 1,
    }))
  )

  const departureMap = new Map<string, typeof stopDepartures[number]>
  const routeOnlyMap = new Map<string, typeof stopDepartures[number]>

  for (const entry of stopDepartures) {
    const key = `${entry.routeCode.toLowerCase()}:${(entry.direction ?? '').toLowerCase()}`
    departureMap.set(key, entry)
    if (!routeOnlyMap.has(entry.routeCode.toLowerCase())) {
      routeOnlyMap.set(entry.routeCode.toLowerCase(), entry)
    }
  }

  const consumedKeys = new Set<string>()

  const routeDepartures = enrichedRoutes.map((route) => {
    const directionKey = `${route.code.toLowerCase()}:${(route.directionName ?? '').toLowerCase()}`
    const schedule = departureMap.get(directionKey) ?? routeOnlyMap.get(route.code.toLowerCase()) ?? null
    if (schedule) {
      consumedKeys.add(schedule.routeCode.toLowerCase())
      if (schedule.direction) {
        consumedKeys.add(`${schedule.routeCode.toLowerCase()}:${schedule.direction.toLowerCase()}`)
      }
    }
    const nextDepartures = schedule
      ? schedule.nextTimes.map((time) => ({
          departureTime: time.time,
          minutesUntil: time.minutesUntil,
          dayOffset: time.dayOffset,
        }))
      : []
    return { route, schedule, nextDepartures }
  })

  for (const entry of stopDepartures) {
    const directionKey = `${entry.routeCode.toLowerCase()}:${(entry.direction ?? '').toLowerCase()}`
    if (consumedKeys.has(directionKey) || consumedKeys.has(entry.routeCode.toLowerCase())) {
      continue
    }
    const fallbackDirection = entry.direction?.toLowerCase() === 'outbound' ? 'outbound' : 'inbound'
    const fallbackRoute = {
      code: entry.routeCode,
      directionId: fallbackDirection === 'outbound' ? 2 : 1,
      directionName: fallbackDirection as 'inbound' | 'outbound',
      sequence: 0,
    }
    routeDepartures.push({
      route: fallbackRoute,
      schedule: entry,
      nextDepartures: entry.nextTimes.map((time) => ({
        departureTime: time.time,
        minutesUntil: time.minutesUntil,
        dayOffset: time.dayOffset,
      })),
    })
  }

  const hasOfficialSchedules = stopDepartures.some((entry) => entry.nextTimes.length > 0)
  const fallbackScheduleHint = `Tiada jadual rasmi direkodkan untuk laluan ini. Anggaran perkhidmatan: ${FALLBACK_SERVICE_SPAN.first} - ${FALLBACK_SERVICE_SPAN.last}, setiap ${FALLBACK_FREQUENCY_MINUTES} minit.`

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-14 sm:px-8 lg:px-12">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/50">
            <Link href="/" className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white">
              Bas.my
            </Link>
            {citySlug ? (
              <>
                <span>•</span>
                <Link
                  href={`/cities/${citySlug}`}
                  className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white"
                >
                  {cityName}
                </Link>
              </>
            ) : null}
            <span>•</span>
            <span className="rounded-full border border-white/20 px-3 py-1 text-white">Hentian {stopData.name}</span>
          </div>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">{stopData.name}</h1>
            {stopData.code ? (
              <p className="text-xs uppercase tracking-[0.3em] text-white/50">Kod hentian · {stopData.code}</p>
            ) : null}
            <p className="max-w-2xl text-sm text-white/70">
              Lihat laluan yang berhenti di sini, jadual keberangkatan seterusnya, dan cadangan hentian berdekatan untuk
              pertukaran.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/planner?stop=${stopData.id}`}
              className="inline-flex items-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-blue-500/20 transition hover:bg-blue-50"
            >
              Rancang perjalanan dari hentian ini
            </Link>
            {citySlug ? (
              <Link
                href={`/cities/${citySlug}`}
                className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:bg-white/20"
              >
                Kembali ke bandar {cityName}
              </Link>
            ) : null}
          </div>
        </header>
        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">Laluan yang berhenti di sini</h2>
            <p className="text-xs text-white/60">Susunan laluan dan giliran hentian bagi hentian ini.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {enrichedRoutes.map((route) => (
              <Link
                key={`${route.code}-${route.directionId}-${route.sequence}`}
                href={`/cities/${citySlug}/routes/${route.code}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/25 hover:bg-white/15"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-white">{route.code}</span>
                  <span className="text-xs uppercase tracking-[0.3em] text-white/40">#{route.sequence}</span>
                </div>
                <p className="mt-2 text-sm text-white/80">{route.directionName}</p>
                {/* direction label already shown above; link is the card itself */}
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">Keberangkatan akan datang</h2>
            <p className="text-xs text-white/60">Senarai keberangkatan seterusnya berdasarkan jadual dan anggaran masa ke hentian ini.</p>
          </div>
          {!hasOfficialSchedules ? (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-sm text-amber-100">
              Jadual rasmi belum tersedia untuk hentian ini. Masa keberangkatan di bawah ialah anggaran berdasarkan data laluan.
            </div>
          ) : null}
          <div className="grid gap-3">
            {routeDepartures.map(({ route, schedule, nextDepartures }) => (
              <div key={`${route.code}-${route.directionId}-${route.sequence}`} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-white">
                      {route.code}
                      {route.directionName ? ` · ${route.directionName}` : ''}
                    </h3>
                    {schedule?.routeName ? (
                      <p className="text-xs text-white/55">{schedule.routeName}</p>
                    ) : null}
                    {schedule?.dayLine ? (
                      <p className="text-[11px] uppercase tracking-[0.25em] text-white/40">{schedule.dayLine}</p>
                    ) : null}
                  </div>
                  <Link className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60 hover:text-white" href={`/cities/${citySlug}/routes/${route.code}`}>
                    Lihat laluan
                  </Link>
                </div>
                {nextDepartures.length ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {nextDepartures.map((item, idx) => (
                      <div key={`${route.code}-${item.departureTime}-${idx}`} className="rounded-xl border border-white/10 bg-white/10 p-3">
                        <p className="text-xs uppercase tracking-[0.2em] text-white/50">Berlepas</p>
                        <p className="text-lg font-semibold text-white">
                          {item.departureTime}
                          {item.dayOffset > 0 ? <span className="ml-1 text-xs text-white/50">+{item.dayOffset}d</span> : null}
                        </p>
                        <p className="text-xs text-white/60">Dalam {item.minutesUntil} minit</p>
                      </div>
                    ))}
                  </div>
                ) : schedule ? (
                  <p className="text-sm text-white/60">Tiada keberangkatan dalam tempoh 24 jam akan datang.</p>
                ) : (
                  <p className="text-sm text-white/60">{fallbackScheduleHint}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">Hentian berdekatan</h2>
            <p className="text-xs text-white/60">Cadangan hentian dalam lingkungan ~1km untuk pertukaran pantas.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearbyStops.map(({ stop: nearby, distance }, index) => {
              const rawStopIdentifier =
                nearby.stop_id ?? nearby.stop_code ?? nearby.code ?? nearby.id ?? nearby.name ?? undefined
              const numericId =
                typeof rawStopIdentifier === 'number'
                  ? rawStopIdentifier
                  : deriveNumericStopId(rawStopIdentifier ?? nearby.id ?? nearby.name)
              const linkKey = deriveStopKey(rawStopIdentifier ?? `${nearby.name ?? 'stop'}-${numericId}`)
              return (
                <Link
                  key={`${linkKey}-${numericId}-${index}`}
                  href={`/stops/${numericId}`}
                  className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/25 hover:bg-white/15"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-white/90">{nearby.name}</span>
                    <span className="text-xs text-white/60">{distance.toFixed(0)} m</span>
                  </div>
                  <p className="mt-2 text-xs text-white/60">Hentian berdekatan</p>
                </Link>
              )
            })}
            {!nearbyStops.length ? <p className="text-sm text-white/60">Tiada hentian lain berdekatan direkodkan.</p> : null}
          </div>
        </section>
      </div>
    </div>
  )
}
