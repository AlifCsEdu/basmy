import Link from 'next/link'

const featureBullets = [
  'Perbandingan laluan terus dan pertukaran pada satu paparan',
  'Anggaran masa perjalanan, kekerapan dan kos secara automatik',
  'Paparan peta interaktif untuk hentian, pertukaran dan laluan',
]

export function PlannerShowcase() {
  return (
    <section className="rounded-[2.5rem] border border-white/5 bg-gradient-to-br from-slate-950/85 via-slate-900/80 to-slate-950/90 p-10 shadow-[0_30px_70px_rgba(15,23,42,0.55)] backdrop-blur">
      <div className="grid gap-12 lg:grid-cols-[1.05fr,1fr] lg:items-center">
        <div className="space-y-6 text-white">
          <span className="inline-flex items-center gap-2 rounded-full border border-pink-400/30 bg-pink-500/15 px-4 py-1 text-[11px] font-semibold uppercase tracking-[0.35em] text-pink-200">
            Perancang pintar
          </span>
          <div className="space-y-4">
            <h2 className="text-3xl font-semibold sm:text-[2.3rem]">Rancang perjalanan seperti aplikasi transit global</h2>
            <p className="max-w-xl text-sm text-white/70 sm:text-base">
              Pilih bandar, hentian asal dan destinasi — Bas.my menjana cadangan laluan lengkap dengan masa perjalanan,
              titik pertukaran dan anggaran kekerapan. Direka untuk meniru pengalaman Google Maps dan Moovit dalam konteks bas
              Kelantan.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-white/70">
            {featureBullets.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <span className="mt-1 inline-flex h-2.5 w-2.5 flex-shrink-0 rounded-full bg-gradient-to-br from-pink-400 to-rose-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_18px_45px_rgba(236,72,153,0.45)] transition hover:shadow-[0_24px_55px_rgba(236,72,153,0.55)]"
            >
              Buka perancang penuh
            </Link>
            <Link
              href="/cities/kotabharu"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white/75 transition hover:border-white/35 hover:text-white"
            >
              Teroka laluan KB01
            </Link>
          </div>
        </div>

        <div className="relative">
          <div className="absolute -top-10 left-12 hidden h-32 w-32 rounded-full bg-pink-500/20 blur-3xl lg:block" />
          <div className="absolute -bottom-12 right-0 hidden h-36 w-36 rounded-full bg-sky-500/20 blur-3xl lg:block" />

          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/80 shadow-[0_40px_80px_rgba(15,23,42,0.55)] backdrop-blur">
            <div className="border-b border-white/10 px-6 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-white/55">Pratonton peta</p>
              <div className="mt-2 flex items-center justify-between text-sm text-white/75">
                <span>Terminal Kota Bharu</span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold text-white/60">08:20</span>
              </div>
            </div>
            <div className="relative h-72">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(236,72,153,0.45),transparent_60%),radial-gradient(circle_at_80%_70%,rgba(59,130,246,0.4),transparent_60%)]" />
              <div className="absolute inset-6 rounded-[1.6rem] border border-white/10 bg-slate-950/60" />
              <div className="absolute left-[22%] top-[28%] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.6)]" />
              <div className="absolute right-[18%] bottom-[32%] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.6)]" />
              <div className="absolute left-[22%] top-[28%] h-[52%] w-0.5 -translate-x-1/2 bg-gradient-to-b from-pink-400 via-white/60 to-transparent" />
              <div className="absolute left-[22%] top-[28%] w-[48%] border-b border-dashed border-white/40" />
              <div className="absolute right-[18%] bottom-[32%] h-[40%] w-0.5 translate-x-1/2 bg-gradient-to-t from-sky-400 via-white/50 to-transparent" />
              <div className="absolute bottom-10 left-1/2 h-14 w-56 -translate-x-1/2 rounded-full bg-slate-900/80 blur-2xl" />
            </div>
            <div className="border-t border-white/10 px-6 py-5 text-sm text-white/75">
              <div className="flex items-center justify-between">
                <span>TESCO Kota Bharu</span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-semibold text-white/60">08:44</span>
              </div>
              <div className="mt-4 flex items-center justify-between text-xs text-white/50">
                <span>10 hentian • 6.2 km • setiap 12 min</span>
                <span className="text-white/60">RM 2.10</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default PlannerShowcase
