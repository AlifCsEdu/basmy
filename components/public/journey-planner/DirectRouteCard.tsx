"use client"

import { motion } from "framer-motion"
import { useState } from "react"
import type { JourneyDirectPlan } from "./types"

interface DirectRouteCardProps {
  plan: JourneyDirectPlan
  index: number
  formatMinutes: (minutes: number) => string
  onSelectRoute?: () => void
  isFavorite?: boolean
  onToggleFavorite?: () => void
}

export function DirectRouteCard({ plan, index, formatMinutes, onSelectRoute, isFavorite = false, onToggleFavorite }: DirectRouteCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const intermediateCount = plan.intermediateStops ?? plan.stops?.length ?? 0
  const metadata = plan.metadata
  const fareLabel = metadata?.fareEstimate != null ? metadata.fareEstimate.toFixed(2) : null
  const frequencyLabel = metadata?.frequencyMinutes ? `~ every ${metadata.frequencyMinutes} min` : null

  return (
    <motion.article
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06 }}
      whileHover={{ scale: 1.01 }}
      className="overflow-hidden rounded-2xl border border-pink-500/20 bg-gradient-to-br from-slate-900/55 via-slate-950/70 to-slate-950/90 shadow-lg shadow-pink-500/15 transition hover:border-pink-500/40"
    >
      <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectRoute?.()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              onSelectRoute?.()
            }
          }}
          className="flex flex-1 items-center justify-between gap-4 text-left"
          aria-label={`Highlight route ${plan.route.code}`}
          data-route-code={plan.route.code}
        >
          <div className="flex min-w-0 items-baseline gap-3">
            <span className="text-3xl font-bold text-white">{formatMinutes(plan.minutes)}</span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-lg font-semibold tracking-tight text-pink-300">Route {plan.route.code}</span>
                {plan.route.directionName ? (
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70">
                    {plan.route.directionName}
                  </span>
                ) : null}
              </div>
              <p className="truncate text-sm text-white/70">
                {plan.originStop.name}
                <span className="mx-2 text-pink-400">→</span>
                {plan.destinationStop.name}
              </p>
            </div>
          </div>
          <svg
            aria-hidden="true"
            className="h-6 w-6 flex-shrink-0 text-pink-400 transition group-hover:translate-x-1"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={isFavorite ? 'Remove saved plan' : 'Save this plan'}
          aria-pressed={isFavorite}
          onClick={onToggleFavorite}
          className={`rounded-full border px-2.5 py-2 transition ${
            isFavorite ? 'border-yellow-400 bg-yellow-400/10 text-yellow-300' : 'border-white/15 bg-white/5 text-white/60 hover:text-white'
          }`}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill={isFavorite ? '#facc15' : 'none'} stroke="currentColor" strokeWidth={1.8}>
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M11.48 3.499a.905.905 0 011.04 0l6.518 4.42c.532.36.532 1.153 0 1.513l-2.49 1.689c-.271.184-.433.49-.433.817v6.542a.64.64 0 01-.94.566l-3.115-1.577a.64.64 0 00-.588 0l-3.115 1.577a.64.64 0 01-.94-.566v-6.542c0-.327-.162-.633-.433-.817L4.962 9.432c-.532-.36-.532-1.153 0-1.512l6.518-4.421z"
            />
          </svg>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-white/5 px-5 py-3 text-xs text-white/70 sm:px-6">
        <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/30 bg-pink-500/15 px-3 py-1 font-semibold text-pink-200">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M9.05 2.435a1 1 0 0 1 1.9 0l1.07 3.292a1 1 0 0 0 .95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.035a1 1 0 0 0-.364 1.118l1.07 3.292c.3.923-.755 1.688-1.54 1.118l-2.8-2.035a1 1 0 0 0-1.176 0l-2.8 2.035c-.785.57-1.84-.195-1.54-1.118l1.07-3.292a1 1 0 0 0-.364-1.118L2.98 8.227c-.783-.57-.38-1.81.589-1.81h3.462a1 1 0 0 0 .95-.69l1.07-3.292Z" />
          </svg>
          Express
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold text-white/70">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5 3a2 2 0 0 0-2 2v11a1 1 0 0 0 1.555.832L10 13.666l5.445 3.166A1 1 0 0 0 17 16V5a2 2 0 0 0-2-2H5Z" />
          </svg>
          {intermediateCount} stops
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold text-white/70">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 3a7 7 0 1 0 .002 14.002A7 7 0 0 0 10 3Zm.75 3.5a.75.75 0 0 0-1.5 0v3.69l-1.72-1.03a.75.75 0 1 0-.76 1.28l3 1.8A.75.75 0 0 0 11.5 11V6.5Z" />
          </svg>
          {formatMinutes(plan.minutes)}
        </span>
      </div>

      {metadata ? (
        <div className="grid gap-3 border-t border-white/5 px-5 py-3 text-xs text-white/60 sm:grid-cols-3 sm:px-6">
          <div className="space-y-1">
            <p className="uppercase tracking-[0.25em] text-white/45">Fare</p>
            <p className="text-sm font-semibold text-white">
              {fareLabel ? `${metadata.currency === 'MYR' ? 'RM' : metadata.currency ?? 'RM'} ${fareLabel}` : '—'}
            </p>
          </div>
          <div className="space-y-1">
            <p className="uppercase tracking-[0.25em] text-white/45">Frequency</p>
            <p className="text-sm font-semibold text-white">{frequencyLabel ?? 'Check timetable'}</p>
          </div>
          <div className="space-y-1">
            <p className="uppercase tracking-[0.25em] text-white/45">Service span</p>
            <p className="text-sm font-semibold text-white">
              {metadata.firstDeparture ?? '—'} – {metadata.lastDeparture ?? '—'}
            </p>
          </div>
        </div>
      ) : null}

      {plan.stops && plan.stops.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded ? 'true' : 'false'}
            aria-controls={`direct-timeline-${plan.id}`}
            className="flex w-full items-center justify-between border-t border-white/5 px-5 py-3 text-sm text-white/70 transition hover:bg-white/5 hover:text-pink-300 sm:px-6"
          >
            <span>{isExpanded ? 'Hide timeline' : 'Show stop timeline'}</span>
            <svg
              aria-hidden="true"
              className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {isExpanded ? (
            <motion.div
              id={`direct-timeline-${plan.id}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-white/5 bg-slate-950/55 px-5 py-4 sm:px-6"
              role="region"
              aria-live="polite"
            >
              <div className="space-y-3">
                {plan.stops.map((stop, idx) => (
                  <div key={stop?.name ? `${stop.name}-${idx}` : `stop-${idx}`} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <div className="h-2.5 w-2.5 rounded-full bg-pink-400" />
                      {idx < plan.stops!.length - 1 ? <div className="my-1 h-6 w-0.5 bg-pink-500/30" /> : null}
                    </div>
                    <div className="min-w-0 flex-1 pb-2">
                      <div className="text-sm font-medium text-white/90">{stop.name}</div>
                      {stop.arrivalTime ? <div className="text-xs text-white/50">{stop.arrivalTime}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : null}
        </>
      ) : null}
    </motion.article>
  )
}

