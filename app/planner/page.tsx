import Link from 'next/link'
import { Suspense } from 'react'

import { JourneyPlannerContainer } from '@/components/public/journey-planner'

export const metadata = {
  title: 'Perancang Perjalanan Bas.my',
  description:
    'Rancang perjalanan bas anda dengan cadangan laluan terus atau pertukaran, jadual masa terkini, dan hentian berdekatan.',
}

const plannerHighlights = [
  {
    title: 'Cari laluan terbaik',
    description: 'Bandingkan laluan terus atau pertukaran dengan masa perjalanan dan hentian yang jelas.',
  },
  {
    title: 'Liputan pelbagai bandar',
    description: 'Sokong Kota Bharu, Pengkalan Chepa, Wakaf Bharu dan kawasan sekitarnya dalam satu pengalaman.',
  },
]

const plannerTips = [
  'Tetapkan bandar dahulu untuk memuatkan senarai hentian berdekatan.',
  'Cuba dua hentian destinasi berbeza untuk lihat variasi cadangan.',
  'Gunakan perancang penuh jika perlukan peta dan jadual lanjutan.',
]

export default function PlannerPage() {
  return (
    <div className="relative overflow-hidden text-white">
      <div className="pointer-events-none absolute left-1/2 top-[-30%] h-[36rem] w-[36rem] -translate-x-1/2 rounded-full bg-[var(--brand)]/18 blur-[220px]" />
      <div className="pointer-events-none absolute right-[-10%] top-0 h-[28rem] w-[28rem] rounded-full bg-[var(--accent)]/14 blur-[180px]" />

      <section className="mx-auto w-full max-w-6xl px-4 pb-12 pt-16 sm:px-6 lg:px-10 lg:pt-24">
        <div className="space-y-8 animate-fade-in-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-[11px] uppercase tracking-[0.4em] text-white/55">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" />
            Perancang perjalanan
          </div>
          <div className="space-y-4">
            <h1 className="text-balance text-[2.5rem] font-semibold leading-tight sm:text-[3rem] lg:text-[3.4rem]">
              Rancang perjalanan bas anda dengan pengalaman ala aplikasi transit global
            </h1>
            <p className="max-w-2xl text-pretty text-sm leading-relaxed text-white/70 sm:text-base lg:text-lg">
              Pilih bandar, hentian asal dan destinasi — Bas.my akan cadangkan laluan terus atau pertukaran beserta masa
              perjalanan dan hentian pertukaran utama. Direka ringkas untuk projek perancangan bas komuniti.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:max-w-3xl">
            {plannerHighlights.map((item, index) => (
              <div
                key={item.title}
                className="surface-card-alt animate-fade-in-up space-y-2 p-5"
                style={{ animationDelay: `${120 + index * 80}ms` }}
              >
                <p className="text-xs uppercase tracking-[0.35em] text-white/50">{item.title}</p>
                <p className="text-sm text-white/75">{item.description}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.3em] text-white/60">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/80 transition hover:border-white/35 hover:text-white"
            >
              Kembali ke laman utama
            </Link>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2">
              <span className="inline-block h-1 w-6 rounded-full bg-[var(--accent)]" />
              Beta komuniti
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6 lg:px-10">
        <div className="grid gap-8 lg:grid-cols-1 xl:gap-12">
          <Suspense
            fallback={
              <div className="surface-card animate-fade-in-up p-6 text-white/70">Memuatkan perancang perjalanan...</div>
            }
          >
            <div className="animate-fade-in-up [animation-delay:80ms]">
              <JourneyPlannerContainer />
            </div>
          </Suspense>
        </div>
      </section>
    </div>
  )
}
