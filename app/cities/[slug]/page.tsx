import Link from 'next/link'
import { notFound } from 'next/navigation'
import { normalizeCitySlug } from '@/lib/data/city-data'
import { fetchCities, fetchRouteSummaries, fetchStops } from '@/lib/data/fetchers'
import { deriveNumericStopId } from '@/lib/utils/stop-id'

interface Params {
  slug: string
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { slug: rawSlug } = await params
  const slug = normalizeCitySlug(rawSlug)
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === slug)
  if (!city) return { title: 'Bandar tidak dijumpai — Bas.my' }
  return {
    title: `${city.name} · Bas.my`,
    description: `Lihat laluan bas dan hentian utama untuk ${city.name}.`,
  }
}

export default async function CityPage({ params }: { params: Promise<Params> }) {
  const { slug: rawSlug } = await params
  const slug = normalizeCitySlug(rawSlug)
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === slug)
  if (!city) notFound()

  const [{ data: routeSummaries }, { data: stops }] = await Promise.all([
    fetchRouteSummaries(slug),
    fetchStops(slug),
  ])

  const routeLookup = new Map<string, string>()
  routeSummaries.forEach((route) => {
    routeLookup.set(route.route_id, route.route_code)
    routeLookup.set(route.route_code, route.route_code)
  })

  const stopCards = stops
    .map((s) => {
      const numericId = deriveNumericStopId(s.stop_id)
      if (!Number.isFinite(numericId)) return null
      const routes = Array.isArray(s.routes)
        ? (s.routes.map((rid) => routeLookup.get(rid) ?? rid).filter(Boolean).slice(0, 3) as string[])
        : []
      return {
        id: numericId,
        name: s.name,
        routeCodes: routes,
      }
    })
    .filter((entry): entry is { id: number; name: string; routeCodes: string[] } => entry !== null)
    .slice(0, 24)

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-14 sm:px-8 lg:px-12">
        <header className="space-y-4">
          <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-4 py-1 text-xs uppercase tracking-[0.3em] text-white/60">
            Bandar liputan
          </span>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">{city.name}</h1>
            <p className="max-w-2xl text-sm text-white/70">
              Lihat senarai laluan bas yang beroperasi, hentian utama, dan pautan ke jadual terkini. Gunakan perancang
              perjalanan untuk merancang perjalanan lengkap mengikut lokasi sebenar.
            </p>
          </div>
        </header>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-white">Laluan aktif</h2>
              <p className="text-xs text-white/60">
                {routeSummaries.length} laluan bas ditemui untuk bandar ini.
              </p>
            </div>
            <Link
              href={`/planner?city=${encodeURIComponent(city.slug)}`}
              className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/80 transition hover:border-white/30 hover:bg-white/20"
            >
              Rancang perjalanan
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {routeSummaries.map((route) => (
              <Link
                key={route.route_id}
                href={`/cities/${city.slug}/routes/${route.route_code}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/25 hover:bg-white/15"
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg font-semibold text-white">{route.route_code}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.3em] text-white/60">
                    {route.directions.map((d) => (
                      <span key={d} className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5">{d}</span>
                    ))}
                  </span>
                </div>
                <p className="mt-2 text-sm text-white/80">{route.name}</p>
                <p className="mt-1 text-xs text-white/60">Inbound: {route.stopCountInbound} • Outbound: {route.stopCountOutbound}</p>
              </Link>
            ))}
            {!routeSummaries.length ? (
              <p className="text-sm text-white/60">Tiada laluan aktif direkodkan buat masa ini.</p>
            ) : null}
          </div>
        </section>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-white">Hentian utama</h2>
              <p className="text-xs text-white/60">
                Hentian popular dan pertukaran utama untuk bandar {city.name}.
              </p>
            </div>
            <Link
              href={`/cities/${city.slug}/stops`}
              className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white/80 transition hover:border-white/30 hover:bg-white/20"
            >
              Lihat semua hentian
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stopCards.map((stop) => (
              <Link
                key={stop.id}
                href={`/stops/${stop.id}`}
                className="rounded-2xl border border-white/10 bg-white/5 p-4 transition hover:border-white/25 hover:bg-white/15"
              >
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold text-white/90">{stop.name}</span>
                  <span className="text-xs uppercase tracking-[0.3em] text-white/40">Hentian</span>
                </div>
                <p className="mt-2 text-xs text-white/60">{stop.routeCodes.join(', ') || 'Tiada laluan tersenarai'}</p>
              </Link>
            ))}
            {!stopCards.length ? (
              <p className="text-sm text-white/60">Tiada hentian aktif ditemui.</p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  )
}
