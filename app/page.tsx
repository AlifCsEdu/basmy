import { Suspense } from 'react'

import { CitiesSection } from '@/components/public/cities-section'
import { HeroSection } from '@/components/public/hero-section'
import PlannerShowcase from '@/components/public/planner-showcase'
import { StopsOverview } from '@/components/public/stops-overview'

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      <HeroSection />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-12 px-4 py-16 sm:px-6 lg:px-10 lg:py-20">
        <Suspense fallback={<div className="rounded-[2.5rem] border border-white/5 bg-slate-900/60 p-10 text-white/60">Memuatkan bandar...</div>}>
          <CitiesSection />
        </Suspense>

        <Suspense fallback={<div className="rounded-[2.5rem] border border-white/5 bg-slate-900/60 p-10 text-white/60">Memuatkan hentian popular...</div>}>
          <StopsOverview />
        </Suspense>

        <PlannerShowcase />
      </main>
    </div>
  )
}
