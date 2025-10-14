import Link from 'next/link'
import { notFound } from 'next/navigation'
import { fetchCities, fetchRouteSummaries } from '@/lib/data/fetchers'

interface PageParams {
  slug: string
}

interface PageSearchParams {
  q?: string
  sort?: 'code' | 'name' | 'inbound' | 'outbound'
}

export const dynamic = 'force-dynamic'

export default async function CityRoutesPage({ params, searchParams }: { params: Promise<PageParams>; searchParams: PageSearchParams }) {
  const { slug } = await params
  const { data: cities } = await fetchCities()
  const city = cities.find((c) => c.slug === slug)
  if (!city) notFound()

  const { data: routes } = await fetchRouteSummaries(slug)

  const q = (searchParams.q || '').trim().toLowerCase()
  const sort = (searchParams.sort || 'code') as PageSearchParams['sort']

  let filtered = q
    ? routes.filter((r) =>
        r.route_code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.route_id.toLowerCase().includes(q)
      )
    : routes

  filtered = [...filtered].sort((a, b) => {
    switch (sort) {
      case 'name':
        return a.name.localeCompare(b.name)
      case 'inbound':
        return b.stopCountInbound - a.stopCountInbound
      case 'outbound':
        return b.stopCountOutbound - a.stopCountOutbound
      case 'code':
      default:
        return a.route_code.localeCompare(b.route_code)
    }
  })

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-black text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-12 sm:px-8 lg:px-12">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/50">
            <Link href="/" className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white">
              Bas.my
            </Link>
            <span>•</span>
            <Link href={`/cities/${city.slug}`} className="rounded-full border border-white/20 px-3 py-1 text-white/70 transition hover:border-white/40 hover:text-white">
              {city.name}
            </Link>
            <span>•</span>
            <span className="rounded-full border border-white/20 px-3 py-1 text-white">Senarai laluan</span>
          </div>
          <div className="space-y-2">
            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">Laluan {city.name}</h1>
            <p className="max-w-2xl text-sm text-white/70">Cari laluan, tapis mengikut arah dan buka butiran setiap laluan.</p>
          </div>
        </header>

        <form className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-4" method="GET">
          <input
            type="text"
            name="q"
            defaultValue={searchParams.q || ''}
            placeholder="Cari kod laluan atau nama"
            className="min-w-[16rem] flex-1 rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white placeholder-white/40 focus:border-white/30 focus:outline-none"
          />
          <select
            name="sort"
            defaultValue={sort}
            className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/30 focus:outline-none"
          >
            <option className="text-slate-900" value="code">Susun: Kod</option>
            <option className="text-slate-900" value="name">Susun: Nama</option>
            <option className="text-slate-900" value="inbound">Susun: Hentian inbound</option>
            <option className="text-slate-900" value="outbound">Susun: Hentian outbound</option>
          </select>
          <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-blue-500/20 transition hover:bg-blue-50">
            Tapis
          </button>
        </form>

        <section className="grid gap-4 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((route) => (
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
            {!filtered.length ? <p className="text-sm text-white/60">Tiada laluan ditemui.</p> : null}
          </div>
        </section>
      </div>
    </div>
  )
}
