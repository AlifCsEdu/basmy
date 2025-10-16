import { Suspense } from 'react'

import { JourneyPlannerContainer } from '@/components/public/journey-planner'

export const metadata = {
  title: 'Perancang Perjalanan Bas.my',
  description:
    'Rancang perjalanan bas anda dengan cadangan laluan terus atau pertukaran, jadual masa terkini, dan hentian berdekatan.',
}

function PlannerFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-slate-950 text-sm text-white/60">
      Memuatkan perancang perjalanan...
    </div>
  )
}

export default function PlannerPage() {
  return (
    <div className="flex h-screen w-screen flex-col bg-slate-950 text-white lg:h-[100dvh]">
      <Suspense fallback={<PlannerFallback />}>
        <JourneyPlannerContainer />
      </Suspense>
    </div>
  )
}
