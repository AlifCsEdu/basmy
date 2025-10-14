import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCities, fetchRouteDetail } from '@/lib/data/fetchers'

interface Params {
  slug: string
  routeCode: string
}

export async function generateMetadata({ params }: { params: Promise<Params> }) {
  const { slug, routeCode } = await params
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === slug)
  if (!city) return { title: 'Laluan tidak dijumpai — Bas.my' }
  return {
    title: `${routeCode.toUpperCase()} · ${city.name} · Bas.my`,
    description: `Butiran laluan ${routeCode.toUpperCase()} di ${city.name}, termasuk hentian dan jadual terkini.`,
  }
}

export default async function RouteDetailPage({ params }: { params: Promise<Params> }) {
  const { slug, routeCode } = await params
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === slug)
  if (!city) notFound()

  const { data: detail } = await fetchRouteDetail(slug, routeCode)
  if (!detail) notFound()

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-14 sm:px-8 lg:px-12">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/50">
            <Link href="/" className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white">
              Bas.my
            </Link>
            <span>•</span>
            <Link
              href={`/cities/${slug}`}
              className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white"
            >
              {city.name}
            </Link>
            <span>•</span>
            <span className="rounded-full border border-white/20 px-3 py-1 text-white">Laluan {detail.route_code}</span>
          </div>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              Laluan {detail.route_code}
              <span className="block text-2xl text-white/70 sm:text-3xl">{detail.name}</span>
            </h1>
            <p className="max-w-2xl text-sm text-white/70">
              Lihat susunan hentian mengikut arah, gunakan perancang untuk cadangan perjalanan dan masa anggaran.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/planner?city=${slug}&route=${detail.route_code}`}
              className="inline-flex items-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-blue-500/20 transition hover:bg-blue-50"
            >
              Rancang perjalanan melalui laluan ini
            </Link>
            <Link
              href={`/cities/${slug}/stops`}
              className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-5 py-2 text-sm font-semibold text-white/80 transition hover:border-white/40 hover:bg-white/20"
            >
              Lihat semua hentian bandar
            </Link>
          </div>
        </header>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">Arah dan hentian</h2>
            <p className="text-xs text-white/60">Tatal mengikut arah perjalanan untuk melihat turutan hentian.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {(['inbound','outbound'] as const).map((dir) => {
              const seq = detail[dir]
              if (!seq.length) return null
              return (
                <div key={dir} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">{dir}</h3>
                    <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.3em] text-white/60">
                      {seq.length} hentian
                    </span>
                  </div>
                  <ol className="mt-4 space-y-3 border-l border-white/15 pl-4 text-sm text-white/80">
                    {seq.map((stop) => (
                      <li key={`${dir}-${stop.stopId}`} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-3 w-3 rounded-full bg-pink-500 shadow-lg shadow-pink-500/50" />
                        <div className="flex flex-col">
                          <span className="font-semibold text-white">{stop.name}</span>
                          <span className="text-xs text-white/60">Hentian #{stop.sequence}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )
            })}
          </div>
        </section>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="space-y-1">
            <h2 className="text-xl font-semibold text-white">Jadual waktu</h2>
            <p className="text-xs text-white/60">Data jadual akan ditambah kemudian. Sementara itu gunakan perancang.</p>
          </div>
          <p className="text-sm text-white/60">Tiada jadual aktif direkodkan.</p>
        </section>
      </div>
    </div>
  )
}
