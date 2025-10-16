"use client"

import { motion } from "framer-motion"
import { useState } from "react"
import type { JourneyTransferPlan } from "./types"
import { computeWalkingLeg } from "./utils"

interface TransferRouteCardProps {
  plan: JourneyTransferPlan
  index: number
  formatMinutes: (minutes: number) => string
  onSelectRoute?: () => void
  isFavorite?: boolean
  onToggleFavorite?: () => void
}

export function TransferRouteCard({ plan, index, formatMinutes, onSelectRoute, isFavorite = false, onToggleFavorite }: TransferRouteCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const totalStops = plan.segments.reduce((sum, segment) => sum + (segment.stops?.length ?? 0), 0)
  const metadata = plan.metadata
  const fareLabel = metadata?.fareEstimate != null ? metadata.fareEstimate.toFixed(2) : null
  const frequencyLabel = metadata?.frequencyMinutes ? `~ every ${metadata.frequencyMinutes} min` : null

  return (
    <motion.article
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.06 }}
      whileHover={{ scale: 1.01 }}
      className="overflow-hidden rounded-2xl border border-sky-500/25 bg-gradient-to-br from-slate-900/55 via-slate-950/70 to-slate-950/90 shadow-lg shadow-sky-500/15 transition hover:border-sky-400/40"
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
          aria-label="Highlight transfer journey on map"
        >
          <div className="flex min-w-0 items-baseline gap-3">
            <span className="text-3xl font-bold text-white">{formatMinutes(plan.totalMinutes)}</span>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-lg font-semibold tracking-tight text-sky-300">
                  {plan.segments.length} {plan.segments.length === 1 ? "transfer" : "transfers"}
                </span>
                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.35em] text-white/70">
                  {plan.transferStop.name}
                </span>
              </div>
              <p className="truncate text-sm text-white/70">
                {plan.segments[0]?.fromStop.name}
                <span className="mx-2 text-sky-400">→</span>
                {plan.segments.at(-1)?.toStop.name}
              </p>
            </div>
          </div>
          <svg
            aria-hidden="true"
            className="h-6 w-6 flex-shrink-0 text-sky-300 transition group-hover:translate-x-1"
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
        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 font-semibold text-sky-200">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5 3a2 2 0 0 0-2 2v11a1 1 0 0 0 1.555.832L10 13.666l5.445 3.166A1 1 0 0 0 17 16V5a2 2 0 0 0-2-2H5Z" />
          </svg>
          {totalStops} stops total
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-semibold text-white/70">
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10 2a8 8 0 1 0 8 8 8.01 8.01 0 0 0-8-8Zm.75 4.5a.75.75 0 0 0-1.5 0V11c0 .2.08.39.22.53l2.5 2.5a.75.75 0 0 0 1.06-1.06l-2.28-2.28V6.5Z" />
          </svg>
          {formatMinutes(plan.totalMinutes)}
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

      {metadata?.walkingMinutes ? (
        <div className="border-t border-white/5 px-5 py-3 text-xs text-white/60 sm:px-6">
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M13 16h-1v-4h-1m1-4h.01M21 12A9 9 0 1 1 3 12a9 9 0 0 1 18 0Z" />
            </svg>
            <span>
              {metadata.walkingMinutes} min of transfers on foot · plan for short indoor walks between platforms.
            </span>
          </div>
        </div>
      ) : null}

      <div className="border-t border-white/5 bg-slate-950/45 px-5 py-4 sm:px-6">
        <div className="space-y-3">
          {plan.segments.map((segment, idx) => {
            const segmentFare = segment.metadata?.fareEstimate != null ? segment.metadata.fareEstimate.toFixed(2) : null
            const segmentFrequency = segment.metadata?.frequencyMinutes ? `~ every ${segment.metadata.frequencyMinutes} min` : null
            const walkingToNext = segment.metadata?.walkingMinutes ?? 0
            const nextSegment = plan.segments[idx + 1]
            const walkingLeg = nextSegment ? computeWalkingLeg(segment.toStop, nextSegment.fromStop) : null
            const walkingMinutesDisplay = Math.max(1, (walkingLeg?.minutes ?? walkingToNext) || 4)
            return (
              <div key={segment.route?.code ?? `segment-${idx}`} className="space-y-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-sky-400/40 bg-sky-500/20 text-xs font-semibold text-sky-200">
                    {idx + 1}
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-white">Route {segment.route.code}</span>
                      {segment.route.directionName ? (
                        <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.35em] text-white/60">
                          {segment.route.directionName}
                        </span>
                      ) : null}
                      <span className="text-xs text-white/60">• {formatMinutes(segment.minutes)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-white/75">
                      <span>{segment.fromStop.name}</span>
                      <svg className="h-3 w-3 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                      <span>{segment.toStop.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-white/55">
                      {segment.stops && segment.stops.length > 0 ? <span>{segment.stops.length} intermediate stops</span> : null}
                      {segmentFare ? <span>{(segment.metadata?.currency === 'MYR' ? 'RM' : segment.metadata?.currency ?? 'RM') + ` ${segmentFare}`}</span> : null}
                      {segmentFrequency ? <span>{segmentFrequency}</span> : null}
                    </div>
                  </div>
                </div>
                {idx < plan.segments.length - 1 && nextSegment ? (
                  <div className="ml-11 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/65">
                    <svg className="h-4 w-4 text-white/60" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 5l7 7-7 7" />
                    </svg>
                    <span>
                      Walk ~ {walkingMinutesDisplay} min
                      {walkingLeg?.direction ? ` towards ${walkingLeg.direction}` : ''}
                      {walkingLeg?.distanceText ? ` (${walkingLeg.distanceText})` : ''} to {nextSegment.fromStop.name}
                    </span>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>

      {plan.segments.some((segment) => segment.stops && segment.stops.length > 0) ? (
        <>
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded ? "true" : "false"}
            aria-controls={`transfer-timeline-${plan.id}`}
            className="flex w-full items-center justify-between border-t border-white/5 px-5 py-3 text-sm text-white/70 transition hover:bg-white/5 hover:text-sky-300 sm:px-6"
          >
            <span>{isExpanded ? "Hide full stop trail" : "Show full stop trail"}</span>
            <svg
              aria-hidden="true"
              className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {isExpanded ? (
            <motion.div
              id={`transfer-timeline-${plan.id}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-white/5 bg-slate-950/55 px-5 py-4 sm:px-6"
              role="region"
              aria-live="polite"
            >
              <div className="space-y-4">
              {plan.segments.map((segment, segmentIndex) =>
                  segment.stops && segment.stops.length ? (
                    <div key={`${segment.route.code}-${segmentIndex}`} className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-[0.3em] text-sky-300">
                        Segment {segmentIndex + 1} timeline
                      </div>
                      <div className="space-y-2">
                        {segment.stops.map((stop, stopIndex) => (
                          <div key={`${stop?.name ?? 'stop'}-${stopIndex}`} className="flex items-start gap-3">
                            <div className="flex flex-col items-center">
                              <div className="h-2 w-2 rounded-full bg-sky-400" />
                              {stopIndex < segment.stops!.length - 1 ? (
                                <div className="my-1 h-5 w-0.5 bg-sky-500/30" />
                              ) : null}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-white/90">{stop.name}</div>
                              {stop.arrivalTime ? (
                                <div className="text-xs text-white/50">{stop.arrivalTime}</div>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null
                )}
              </div>
            </motion.div>
          ) : null}
        </>
      ) : null}
    </motion.article>
  )
}
