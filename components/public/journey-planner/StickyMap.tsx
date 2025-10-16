"use client"

import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import dynamic from "next/dynamic"
import type { StopOption } from "./types"
import type { MiniRouteMapProps } from "@/components/public/mini-route-map"

const MiniRouteMap = dynamic<MiniRouteMapProps>(
  () => import("@/components/public/mini-route-map").then((mod) => mod.default),
  { ssr: false }
)

interface StickyMapProps {
  originStop?: StopOption
  destinationStop?: StopOption
  allStops?: StopOption[]
  selectedRoute?: {
    code: string
    stops: StopOption[]
    segments?: Array<{
      type: 'ride' | 'transfer'
      label: string
      color: string
      stops: StopOption[]
    }>
    walkingSegments?: Array<{
      from: StopOption
      to: StopOption
      minutes?: number
    }>
  }
  hasResults: boolean
}

export function StickyMap({
  originStop,
  destinationStop,
  allStops = [],
  selectedRoute,
  hasResults
}: StickyMapProps) {
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [invalidateKey, setInvalidateKey] = useState(0)
  
  // Guard against accidental server-side rendering or environments without window
  if (typeof window === 'undefined') return null

  // Show map when stop data exists even if no search results are present.
  // This lets users inspect bus stops (allStops) before running a route search.
  if (!hasResults && (!allStops || allStops.length === 0)) return null
  
  return (
    <>
      {/* Desktop: Sticky Map */}
      <div className="hidden lg:block">
        <div className="sticky top-6 space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between rounded-t-2xl border border-b-0 border-white/10 bg-slate-900/90 p-4">
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              <h3 className="text-sm font-semibold text-white">Route Map</h3>
            </div>
            <button
              onClick={() => {
                setIsFullscreen(true)
                // Delay invalidate to allow modal animation/mount
                setTimeout(() => setInvalidateKey((k) => k + 1), 300)
              }}
              className="rounded-lg p-2 text-white/60 transition hover:bg-white/10 hover:text-pink-300"
              aria-label="Fullscreen map"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
              </svg>
            </button>
          </div>
          
          {/* Map Container */}
          <div className="overflow-hidden rounded-b-2xl border border-white/10 bg-slate-900/90">
            <div className="h-[500px]">
              <MiniRouteMap
                className="h-full"
                originStop={originStop}
                destinationStop={destinationStop}
                routeStops={selectedRoute?.stops || []}
                routeSegments={selectedRoute?.segments || []}
                walkingSegments={selectedRoute?.walkingSegments || []}
                allStops={allStops}
                refreshKey={invalidateKey}
              />
            </div>
          </div>
        </div>
      </div>
      
      {/* Mobile: Collapsible Map */}
      <div className="lg:hidden">
        <motion.div
          initial={false}
          className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/90"
        >
          <button
            onClick={() => {
              setIsCollapsed(!isCollapsed)
              // Delay invalidate to allow collapse/expand animation
              setTimeout(() => setInvalidateKey((k) => k + 1), 350)
            }}
            className="flex w-full items-center justify-between p-4 text-left transition hover:bg-white/5"
          >
            <div className="flex items-center gap-2">
              <svg className="h-5 w-5 text-pink-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              <span className="text-sm font-semibold text-white">
                {isCollapsed ? 'Show' : 'Hide'} Map
              </span>
            </div>
            <svg
              className={`h-5 w-5 text-white/60 transition-transform ${isCollapsed ? '' : 'rotate-180'}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          
          <AnimatePresence initial={false}>
            {!isCollapsed && (
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: 300 }}
                exit={{ height: 0 }}
                transition={{ duration: 0.3 }}
                className="border-t border-white/10"
              >
                <MiniRouteMap
                  className="h-full"
                  originStop={originStop}
                  destinationStop={destinationStop}
                  routeStops={selectedRoute?.stops || []}
                  routeSegments={selectedRoute?.segments || []}
                  walkingSegments={selectedRoute?.walkingSegments || []}
                  allStops={allStops}
                  refreshKey={invalidateKey}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
      
      {/* Fullscreen Modal */}
      <AnimatePresence>
        {isFullscreen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/90 p-4"
            onClick={() => {
              setIsFullscreen(false)
              // Short delay to trigger a reflow when closing
              setTimeout(() => setInvalidateKey((k) => k + 1), 100)
            }}
          >
            <div className="flex h-full flex-col">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">Route Map</h2>
                <button
                  onClick={() => setIsFullscreen(false)}
                  aria-label="Close fullscreen map"
                  className="rounded-lg p-2 text-white/60 transition hover:bg-white/10 hover:text-white"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="flex-1 overflow-hidden rounded-2xl border border-white/10">
                <MiniRouteMap
                  className="h-full"
                  originStop={originStop}
                  destinationStop={destinationStop}
                  routeStops={selectedRoute?.stops || []}
                  routeSegments={selectedRoute?.segments || []}
                  walkingSegments={selectedRoute?.walkingSegments || []}
                  allStops={allStops}
                  refreshKey={invalidateKey}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export default StickyMap
