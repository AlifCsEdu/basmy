import Link from 'next/link'

import { getCities, type CityRecord } from '@/lib/db/city'

export async function CitiesSection() {
  const cities = (await getCities()) as CityRecord[]

  if (!cities?.length) {
    return <div className="surface-card p-6 text-white/70">Tiada data bandar buat masa ini.</div>
  }

  return (
    <section id="bandar" className="surface-card space-y-6 p-6 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.35em] text-white/55">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            Bandar liputan
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Bandar yang disokong Bas.my</h2>
          <p className="max-w-2xl text-sm text-white/65 sm:text-base">
            Terokai nod pengangkutan utama Kelantan dan bandar berkaitan. Setiap profil bandar menampilkan laluan, jadual,
            dan hentian penting.
          </p>
        </div>
        <span className="hidden rounded-full border border-white/10 bg-white/5 px-4 py-1 text-xs uppercase tracking-[0.35em] text-white/50 sm:inline-flex">
          {cities.length} bandar aktif
        </span>
      </div>

      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
        {cities.map((city) => (
          <Link
            key={city.id}
            href={`/cities/${city.slug}`}
            className="group relative flex min-w-[220px] snap-start flex-col gap-3 rounded-3xl border border-transparent bg-white/5 p-5 transition hover:border-[var(--accent)]/40 hover:bg-white/10"
          >
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold text-white/90">{city.name}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] uppercase tracking-[0.35em] text-white/55 transition group-hover:border-[var(--accent)]/40 group-hover:text-[var(--accent)]">
                Lihat
              </span>
            </div>
            <p className="text-xs text-white/60">
              Gambaran keseluruhan laluan, sambungan regional, dan hentian penting untuk bandar {city.name}.
            </p>
            <span className="absolute -left-3 top-6 h-12 w-12 rounded-full bg-[var(--accent)]/10 opacity-0 blur-2xl transition group-hover:opacity-100" />
          </Link>
        ))}
      </div>
    </section>
  )
}
