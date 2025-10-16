import Link from 'next/link'

import { getCities, type CityRecord } from '@/lib/db/city'

export async function CitiesSection() {
  const cities = (await getCities()) as CityRecord[]

  if (!cities?.length) {
    return (
      <section id="bandar" className="rounded-4xl border border-white/5 bg-slate-900/60 p-10 text-white/70 backdrop-blur">
        Tiada data bandar buat masa ini.
      </section>
    )
  }

  return (
    <section
      id="bandar"
      className="rounded-[2.5rem] border border-white/5 bg-gradient-to-br from-slate-900/80 via-slate-950/90 to-slate-900/80 p-10 shadow-[0_30px_60px_rgba(15,23,42,0.45)] backdrop-blur"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3 text-white">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/65">
            <span className="h-1.5 w-1.5 rounded-full bg-pink-400" />
            Bandar liputan
          </p>
          <h2 className="text-3xl font-semibold sm:text-[2.2rem]">Bandar yang disokong Bas.my</h2>
          <p className="max-w-2xl text-sm text-white/65 sm:text-base">
            Terokai nod pengangkutan utama Kelantan dan bandar berkaitan. Setiap profil bandar menampilkan laluan, jadual dan
            hentian penting.
          </p>
        </div>
        <span className="hidden rounded-full border border-white/15 bg-white/10 px-5 py-2 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/60 sm:inline-flex">
          {cities.length} bandar aktif
        </span>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cities.map((city, index) => (
          <Link
            key={city.id}
            href={`/cities/${city.slug}`}
            className="group relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/5 p-6 transition hover:border-pink-400/40 hover:bg-pink-500/5"
          >
            <div className="absolute -top-10 right-[-20%] h-40 w-40 rounded-full bg-pink-500/20 blur-3xl opacity-0 transition group-hover:opacity-100" />
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-white">{city.name}</h3>
                <p className="text-sm text-white/60">Profil bandar, laluan utama serta akses ke hentian dan jadual rasmi.</p>
              </div>
              <span className="rounded-full border border-white/15 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.35em] text-white/60 transition group-hover:border-white/35 group-hover:text-white">
                Lihat
              </span>
            </div>
            <div className="mt-6 flex items-center gap-2 text-xs text-white/45">
              <span className="inline-flex h-2 w-2 rounded-full bg-green-400/70" />
              <span>Integrasi jadual, hentian &amp; laluan</span>
            </div>
            <div className="mt-5 flex items-center gap-6 text-[11px] text-white/55">
              <span>#{index + 1} • Terhangat</span>
              <span>+50 hentian dipetakan</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
