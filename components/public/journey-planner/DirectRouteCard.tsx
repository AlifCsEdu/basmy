"use client"

import { motion } from "framer-motion"
import { useState } from "react"
import type { JourneyDirectPlan } from "./types"

interface DirectRouteCardProps {
  plan: JourneyDirectPlan
  index: number
  formatMinutes: (minutes: number) => string
  onSelectRoute?: () => void
}

export function DirectRouteCard({ plan, index, formatMinutes, onSelectRoute }: DirectRouteCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      whileHover={{ scale: 1.02 }}
      className="overflow-hidden rounded-2xl border border-pink-500/20 bg-gradient-to-br from-slate-900/50 to-slate-950/50 shadow-lg transition hover:border-pink-500/40 hover:shadow-pink-500/20"
    >
      {/* Header (clickable to select this route) */}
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
          <span className="text-3xl font-bold text-white min-w-0">{formatMinutes(plan.minutes)}</span>
          <span className="text-2xl font-semibold text-pink-400 truncate min-w-0">Route {plan.route.code}</span>
        </div>
        <svg aria-hidden="true" className="h-6 w-6 flex-shrink-0 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
      
      {/* Route Info */}
      <div className="space-y-2 border-t border-white/5 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-sm text-white/80">
          <span className="font-medium">{plan.originStop.name}</span>
          <svg className="h-4 w-4 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
          <span className="font-medium">{plan.destinationStop.name}</span>
        </div>
        
        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/30 bg-pink-500/10 px-2 py-1 text-pink-300">
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            {plan.intermediateStops || 0} stops
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/30 bg-pink-500/10 px-2 py-1 text-pink-300">
            Direct
          </span>
        </div>
      </div>
      
      {/* Expandable Timeline */}
      {plan.stops && plan.stops.length > 0 && (
        <>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            aria-expanded={isExpanded ? 'true' : 'false'}
            aria-controls={'direct-timeline-' + plan.id}
            aria-label={`Toggle timeline for route ${plan.route.code}`}
            className="w-full border-t border-white/5 px-4 py-3 text-left text-sm text-white/70 transition hover:bg-white/5 hover:text-pink-300 sm:px-6"
          >
            <div className="flex items-center justify-between">
              <span>{isExpanded ? "Hide" : "Show"} timeline</span>
              <svg aria-hidden="true" className={`h-4 w-4 transition-transform ${isExpanded ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </button>
          
          {isExpanded && (
            <motion.div
              id={`direct-timeline-${plan.id}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-white/5 bg-slate-950/50 px-4 py-4 sm:px-6"
              role="region"
              aria-live="polite"
            >
              <div className="space-y-3">
                {plan.stops.map((stop, i) => (
                  <div key={stop?.name ? `${stop.name}-${i}` : `stop-${i}`} className="flex items-start gap-3">
                    <div className="flex flex-col items-center">
                      <div className="h-2.5 w-2.5 rounded-full bg-pink-400" />
                      {i < plan.stops!.length - 1 && (
                        <div className="my-1 h-6 w-0.5 bg-pink-500/30" />
                      )}
                    </div>
                    <div className="flex-1 pb-2 min-w-0">
                      <div className="text-sm font-medium text-white/90">{stop.name}</div>
                      {stop.arrivalTime && (
                        <div className="text-xs text-white/50">{stop.arrivalTime}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  )
}