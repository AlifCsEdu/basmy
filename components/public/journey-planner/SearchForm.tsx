"use client"

import { motion } from "framer-motion"
import { useTranslation } from "@/lib/i18n/context"
import type { City, StopOption } from "./types"

interface SearchFormProps {
  cities: City[]
  stops: StopOption[]
  citySlug: string
  originStopId: string
  destinationStopId: string
  onCityChange: (slug: string) => void
  onOriginChange: (id: string) => void
  onDestinationChange: (id: string) => void
  onSwapStops: () => void
  onSubmit: (e: React.FormEvent) => void
  isLoading: boolean
  isLoadingCities: boolean
  error?: string
}

export function SearchForm({
  cities,
  stops,
  citySlug,
  originStopId,
  destinationStopId,
  onCityChange,
  onOriginChange,
  onDestinationChange,
  onSwapStops,
  onSubmit,
  isLoading,
  isLoadingCities,
  error
}: SearchFormProps) {
  const { t } = useTranslation()
  
  const stopOptions = stops.map(stop => ({
    value: String(stop.id),
    label: stop.name
  }))
  
  const formDisabled = !citySlug || !originStopId || !destinationStopId || originStopId === destinationStopId
  
  return (
    <motion.form
      role="search"
      aria-label="Journey planner search"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={onSubmit}
      className="space-y-4 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-6 shadow-2xl backdrop-blur sm:p-8"
    >
      <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr_1fr]">
        {/* City Select */}
        <div className="space-y-2">
          <label htmlFor="city-select" className="block text-sm font-semibold text-white">
            <span className="text-pink-400">1.</span> {t.planner.step1?.replace("1. ", "") || "Select City"}
          </label>
          <select
            id="city-select"
            aria-label="Select city"
            value={citySlug}
            onChange={(e) => onCityChange(e.target.value)}
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30"
          >
            <option value="" disabled className="bg-slate-900">
              {isLoadingCities ? (t.common?.loading || "Loading...") : (t.planner.city || "Select City")}
            </option>
            {cities.map(city => (
              <option key={city.id} value={city.slug} className="bg-slate-900">
                {city.name}
              </option>
            ))}
          </select>
        </div>
        
        {/* Swap Button (desktop) */}
        <div className="hidden items-end pb-3 lg:flex">
          <motion.button
            type="button"
            onClick={onSwapStops}
            disabled={!originStopId || !destinationStopId}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="rounded-full border border-white/20 p-3 text-white/70 transition hover:border-pink-500/40 hover:bg-pink-500/10 hover:text-pink-300 disabled:opacity-30 disabled:hover:border-white/20 disabled:hover:bg-transparent"
            aria-label="Swap origin and destination"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
          </motion.button>
        </div>
        
        {/* Origin Select */}
        <div className="space-y-2">
          <label htmlFor="origin-select" className="block text-sm font-semibold text-white">
            <span className="text-pink-400">2.</span> {t.planner.step2?.replace("2. ", "") || "Origin"}
          </label>
          <select
            id="origin-select"
            aria-label="Origin stop"
            value={originStopId}
            onChange={(e) => onOriginChange(e.target.value)}
            disabled={!stopOptions.length}
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <option value="" className="bg-slate-900">{t.planner.noStops || "No stops"}</option>
            {stopOptions.map(option => (
              <option key={option.value} value={option.value} className="bg-slate-900">
                {option.label}
              </option>
            ))}
          </select>
        </div>
        
        {/* Destination Select */}
        <div className="space-y-2">
          <label htmlFor="destination-select" className="block text-sm font-semibold text-white">
            <span className="text-pink-400">3.</span> {t.planner.step3?.replace("3. ", "") || "Destination"}
          </label>
          <select
            id="destination-select"
            aria-label="Destination stop"
            value={destinationStopId}
            onChange={(e) => onDestinationChange(e.target.value)}
            disabled={!stopOptions.length}
            className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <option value="" className="bg-slate-900">{t.planner.noStops || "No stops"}</option>
            {stopOptions.filter(opt => opt.value !== originStopId).map(option => (
              <option key={option.value} value={option.value} className="bg-slate-900">
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      
      {/* Mobile Swap */}
      <div className="flex justify-center lg:hidden">
        <motion.button
          type="button"
          aria-label="Swap origin and destination"
          onClick={onSwapStops}
          disabled={!originStopId || !destinationStopId}
          whileTap={{ scale: 0.95 }}
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-sm text-white/70 transition hover:border-pink-500/40 hover:bg-pink-500/10 hover:text-pink-300 disabled:opacity-30"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
          </svg>
          Swap stops
        </motion.button>
      </div>
      
      {/* Submit */}
      <div className="pt-2">
        <motion.button
          type="submit"
          disabled={formDisabled || isLoading}
          whileHover={{ scale: formDisabled ? 1 : 1.02 }}
          whileTap={{ scale: formDisabled ? 1 : 0.98 }}
          className="w-full rounded-2xl bg-gradient-to-r from-pink-500 to-pink-600 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-pink-500/25 transition hover:shadow-xl hover:shadow-pink-500/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none sm:w-auto"
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <svg className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              {t.planner.planning || "Planning..."}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              {t.planner.searchRoutes || "Search Routes"}
            </span>
          )}
        </motion.button>
      </div>
      
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          {error}
        </motion.div>
      )}
    </motion.form>
  )
}