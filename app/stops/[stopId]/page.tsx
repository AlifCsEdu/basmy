import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCities, fetchStop, fetchRoutesServingStop, fetchNearbyStops } from '@/lib/data/fetchers'

interface Params {
  stopId: string
}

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
  let stopData: { id: number; name: string; latitude: number; longitude: number } | null = null
  for (const c of cities) {
    const { stop } = await fetchStop(c.slug, stopId)
    const s = stop
    if (s) {
      citySlug = c.slug
      cityName = c.name
      stopData = { id: stopId, name: s.name, latitude: s.latitude, longitude: s.longitude }
      break
    }
  }
  if (!citySlug || !stopData) notFound()

  const [{ data: servingRoutes }, { data: nearbyStops }] = await Promise.all([
    fetchRoutesServingStop(citySlug!, stopId),
    fetchNearbyStops(citySlug!, stopId, 8),
  ])

  const enrichedRoutes = servingRoutes.flatMap((r) =>
    r.directions.map((d) => ({
      code: r.route_code,
      directionId: d === 'inbound' ? 1 : 2,
      directionName: d,
      sequence: r.sequences.find((x) => x.direction === d)?.sequence ?? 1,
    }))
  )

  const departures = enrichedRoutes.map((route) => ({ route, nextDepartures: [] as { departureTime: string; minutesUntil: number }[] }))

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
          <div className="grid gap-3">
            {departures.map(({ route, nextDepartures }) => (
              <div key={`${route.code}-${route.directionId}`} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-base font-semibold text-white">{route.code} · {route.directionName}</h3>
                  <Link className="text-xs font-semibold uppercase tracking-[0.2em] text-white/60 hover:text-white" href={`/cities/${citySlug}/routes/${route.code}`}>
                    Lihat laluan
                  </Link>
                </div>
                {nextDepartures.length ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {nextDepartures.map((item) => (
                      <div key={`${route.code}-${item.departureTime}`} className="rounded-xl border border-white/10 bg-white/10 p-3">
                        <p className="text-xs uppercase tracking-[0.2em] text-white/50">Berlepas</p>
                        <p className="text-lg font-semibold text-white">{item.departureTime}</p>
                        <p className="text-xs text-white/60">Dalam {item.minutesUntil} minit</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-white/60">Tiada data jadual untuk laluan ini.</p>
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
            {nearbyStops.map(({ stop: nearby, distance }) => (
              <Link
                key={Number(String(nearby.stop_id).replace(/\D+/g, ''))}
                href={`/stops/${Number(String(nearby.stop_id).replace(/\D+/g, ''))}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/25 hover:bg-white/15"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold text-white/90">{nearby.name}</span>
                  <span className="text-xs text-white/60">{distance.toFixed(0)} m</span>
                </div>
                <p className="mt-2 text-xs text-white/60">Hentian berdekatan</p>
              </Link>
            ))}
            {!nearbyStops.length ? <p className="text-sm text-white/60">Tiada hentian lain berdekatan direkodkan.</p> : null}
          </div>
        </section>
      </div>
    </div>
  )
}
