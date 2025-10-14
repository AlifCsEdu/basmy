"use client"

import { motion } from "framer-motion"
import { useState } from "react"
import type { JourneyTransferPlan } from "./types"

interface TransferRouteCardProps {
  plan: JourneyTransferPlan
  index: number
  formatMinutes: (minutes: number) => string
  onSelectRoute?: () => void
}

export function TransferRouteCard({ plan, index, formatMinutes, onSelectRoute }: TransferRouteCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const totalStops = plan.segments.reduce((sum, seg) => sum + (seg.stops?.length || 0), 0)
  
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      whileHover={{ scale: 1.02 }}
      className="overflow-hidden rounded-2xl border border-pink-500/20 bg-gradient-to-br from-slate-900/50 to-slate-950/50 shadow-lg transition hover:border-pink-500/40 hover:shadow-pink-500/20"
    >
      {/* Header (clickable to select this transfer option) */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelectRoute?.()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelectRoute?.()
          }
        }}
        className="flex items-center justify-between gap-4 p-4 sm:p-6 cursor-pointer"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="text-3xl font-bold text-white min-w-0">{formatMinutes(plan.totalMinutes)}</span>
          <span className="text-lg font-medium text-pink-300 truncate min-w-0">{plan.segments.length} transfers</span>
        </div>
        <svg aria-hidden="true" className="h-6 w-6 flex-shrink-0 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
      
      {/* Transfer Point */}
      <div className="space-y-2 border-t border-white/5 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm text-white/70">
          <svg className="h-4 w-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
          </svg>
          Transfer at <span className="font-medium text-white">{plan.transferStop.name}</span>
        </div>
        
        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/30 bg-pink-500/10 px-2 py-1 text-pink-300">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            {plan.segments.length} segments
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/30 bg-pink-500/10 px-2 py-1 text-pink-300">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
            </svg>
            {totalStops} stops
          </span>
        </div>
      </div>
      
      {/* Segments */}
      <div className="border-t border-white/5 bg-slate-950/30 px-4 py-4 sm:px-6">
        <div className="space-y-3">
          {plan.segments.map((segment, i) => (
            <div key={segment.route?.code ?? `seg-${i}`} className="flex items-start gap-3">
              <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border border-pink-500/30 bg-pink-500/10 text-xs font-semibold text-pink-300">
                {i + 1}
              </div>
              <div className="flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-base font-semibold text-pink-400">Route {segment.route.code}</span>
                  <span className="text-sm text-white/60">({formatMinutes(segment.minutes)})</span>
                </div>
                <div className="mt-1 flex items-center gap-2 text-sm text-white/70">
                  <span>{segment.fromStop.name}</span>
                  <svg className="h-3 w-3 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                  <span>{segment.toStop.name}</span>
                </div>
                {segment.stops && segment.stops.length > 0 && (
                  <div className="mt-1 text-xs text-white/50">
                    {segment.stops.length} stops
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Expandable Full Timeline */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        aria-expanded={isExpanded ? 'true' : 'false'}
        aria-controls={'transfer-timeline-' + plan.id}
        aria-label={`Toggle full timeline for transfer option ${plan.id}`}
        className="w-full border-t border-white/5 px-4 py-3 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-pink-300 sm:px-6"
      >
        <div className="flex items-center justify-between">
          <span>{isExpanded ? "Hide" : "Show"} full timeline</span>
          <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>
      
      {isExpanded && (
        <motion.div
          id={`transfer-timeline-${plan.id}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className="border-t border-white/5 bg-slate-950/50 px-4 py-4 sm:px-6"
          role="region"
          aria-live="polite"
        >
          <div className="space-y-4">
            {plan.segments.map((segment, segIndex) => (
              <div key={segment.route?.code ?? `seg-${segIndex}`}>
                <div className="mb-2 text-xs font-semibold text-pink-400">
                  Segment {segIndex + 1}: Route {segment.route.code}
                </div>
                {segment.stops && segment.stops.length > 0 && (
                  <div className="space-y-2 pl-3">
                    {segment.stops.map((stop, stopIndex) => (
                      <div key={`${stop?.name ?? 'stop'}-${stopIndex}`} className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className="h-2 w-2 rounded-full bg-pink-400" />
                          {stopIndex < segment.stops!.length - 1 && (
                            <div className="my-1 h-5 w-0.5 bg-pink-500/30" />
                          )}
                        </div>
                        <div className="flex-1 text-sm min-w-0">
                          <div className="text-white/90">{stop.name}</div>
                          {stop.arrivalTime && (
                            <div className="text-xs text-white/50">{stop.arrivalTime}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  )
}