import Link from 'next/link'
import { Suspense } from 'react'

import { CitiesSection } from '@/components/public/cities-section'
import { HeroSection } from '@/components/public/hero-section'
import { JourneyPlannerContainer } from '@/components/public/journey-planner'
import { StopsOverview } from '@/components/public/stops-overview'

export default function HomePage() {
  return (
    <div className="min-h-screen text-white">
      <div className="relative">
        <HeroSection />
      </div>

      <main className="mx-auto w-full max-w-6xl space-y-12 px-4 py-12 sm:px-6 sm:py-16 lg:px-10 lg:py-20 xl:space-y-16">
        <Suspense fallback={<div className="surface-card p-6 text-white/60">Memuatkan bandar...</div>}>
          <CitiesSection />
        </Suspense>

        <Suspense fallback={<div className="surface-card p-6 text-white/60">Memuatkan hentian popular...</div>}>
          <StopsOverview />
        </Suspense>

        <Suspense fallback={<div className="surface-card p-6 text-white/60">Memuatkan perancang perjalanan...</div>}>
          <JourneyPlannerContainer />
        </Suspense>
      </main>
    </div>
  )
}
