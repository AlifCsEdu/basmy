"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { motion } from "framer-motion"
import { useTranslation } from "@/lib/i18n/context"
import { CitySwitcher } from "@/components/public/city-switcher"
import { useCity } from "@/lib/context/city-context"
import type { StopOption } from "./types"

type StopSearchFieldProps = {
  id: string
  query: string
  placeholder: string
  stops: StopOption[]
  selectedId: string
  disabled?: boolean
  onQueryChange: (value: string) => void
  onSelectStop: (stop: StopOption) => void
  dataTestId?: string
}

function StopSearchField({
  id,
  query,
  placeholder,
  stops,
  selectedId,
  disabled = false,
  onQueryChange,
  onSelectStop,
  dataTestId,
}: StopSearchFieldProps) {
  const [open, setOpen] = useState(false)
  const [highlightIndex, setHighlightIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const normalizedQuery = query.trim().toLowerCase()

  const filteredStops = useMemo(() => {
    const base = stops
    if (!normalizedQuery) return base.slice(0, 8)
    return base
      .filter((stop) => {
        const name = stop.name?.toLowerCase() ?? ""
        const code = stop.code?.toLowerCase() ?? ""
        return name.includes(normalizedQuery) || code.includes(normalizedQuery)
      })
      .slice(0, 8)
  }, [normalizedQuery, stops])

  useEffect(() => {
    if (highlightIndex >= filteredStops.length) {
      setHighlightIndex(0)
    }
  }, [filteredStops.length, highlightIndex])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!containerRef.current) return
      if (!containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setHighlightIndex(0)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleSelect = useCallback(
    (stop: StopOption) => {
      onSelectStop(stop)
      onQueryChange(stop.name)
      setOpen(false)
    },
    [onQueryChange, onSelectStop]
  )

  return (
    <div className="relative" ref={containerRef}>
      <input
        id={id}
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-options`}
        aria-autocomplete="list"
        aria-activedescendant={open && filteredStops[highlightIndex] ? `${id}-option-${filteredStops[highlightIndex].id}` : undefined}
        disabled={disabled}
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/90 outline-none transition focus:border-pink-500/60 focus:ring-2 focus:ring-pink-500/30 disabled:cursor-not-allowed disabled:opacity-40"
        placeholder={placeholder}
        autoComplete="off"
        value={query}
        data-testid={dataTestId}
        onFocus={() => {
          if (!disabled) {
            setOpen(true)
          }
        }}
        onChange={(event) => {
          onQueryChange(event.target.value)
          setOpen(true)
          setHighlightIndex(0)
        }}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            setOpen(true)
            return
          }
          if (event.key === "ArrowDown") {
            event.preventDefault()
            setHighlightIndex((prev) => (prev + 1) % Math.max(filteredStops.length, 1))
          } else if (event.key === "ArrowUp") {
            event.preventDefault()
            setHighlightIndex((prev) => {
              if (!filteredStops.length) return 0
              return prev === 0 ? filteredStops.length - 1 : prev - 1
            })
          } else if (event.key === "Enter") {
            if (filteredStops[highlightIndex]) {
              event.preventDefault()
              handleSelect(filteredStops[highlightIndex])
            }
          } else if (event.key === "Escape") {
            setOpen(false)
          }
        }}
      />
      {query && !disabled ? (
        <button
          type="button"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-white/10 p-1 text-white/60 transition hover:text-white"
          onClick={() => {
            onQueryChange("")
            setOpen(true)
            setHighlightIndex(0)
          }}
          aria-label="Clear stop search"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      ) : null}

      {open && filteredStops.length > 0 ? (
        <ul
          id={`${id}-options`}
          role="listbox"
          className="absolute z-20 mt-2 max-h-56 w-full overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/95 p-2 text-sm shadow-xl shadow-black/30"
        >
          {filteredStops.map((stop, index) => {
            const isHighlighted = index === highlightIndex
            const isSelected = String(stop.id) === selectedId
            return (
              <li
                key={stop.id}
                id={`${id}-option-${stop.id}`}
                role="option"
                aria-selected={isSelected}
                className={`flex cursor-pointer flex-col gap-1 rounded-xl px-3 py-2 transition ${
                  isHighlighted || isSelected ? "bg-pink-500/20 text-white" : "text-white/80 hover:bg-pink-500/10"
                }`}
                onMouseDown={(event) => {
                  event.preventDefault()
                  handleSelect(stop)
                }}
              >
                <span className="font-medium">{stop.name}</span>
                <span className="text-xs text-white/60">
                  {stop.code ? stop.code : "Stop"} · {stop.routes?.slice(0, 3)?.join(", ") ?? "No routes"}
                </span>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}

interface SearchFormProps {
  stops: StopOption[]
  originStopId: string
  destinationStopId: string
  onOriginChange: (id: string) => void
  onDestinationChange: (id: string) => void
  onSwapStops: () => void
  onSubmit: (e: React.FormEvent) => void
  isLoading: boolean
  error?: string
}

export function SearchForm({
  stops,
  originStopId,
  destinationStopId,
  onOriginChange,
  onDestinationChange,
  onSwapStops,
  onSubmit,
  isLoading,
  error
}: SearchFormProps) {
  const { t } = useTranslation()
  const { currentCity, loading: loadingCities } = useCity()
  const [originQuery, setOriginQuery] = useState("")
  const [destinationQuery, setDestinationQuery] = useState("")

  const stopOptions = useMemo(
    () =>
      stops.map((stop) => ({
        value: String(stop.id),
        label: stop.name,
      })),
    [stops]
  )

  const formDisabled = !currentCity?.slug || !originStopId || !destinationStopId || originStopId === destinationStopId

  useEffect(() => {
    const match = stops.find((stop) => String(stop.id) === originStopId)
    setOriginQuery(match?.name ?? "")
  }, [originStopId, stops])

  useEffect(() => {
    const match = stops.find((stop) => String(stop.id) === destinationStopId)
    setDestinationQuery(match?.name ?? "")
  }, [destinationStopId, stops])

  const destinationStops = useMemo(
    () => stops.filter((stop) => String(stop.id) !== originStopId),
    [originStopId, stops]
  )

  return (
    <motion.form
      role="search"
      aria-label="Journey planner search"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={onSubmit}
      className="space-y-5 rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900/90 to-slate-950/90 p-6 shadow-2xl backdrop-blur sm:p-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/50">
            {t.planner?.cityActiveLabel ?? 'Active city'}
          </p>
          <p className="mt-1 text-base font-semibold text-white">
            {loadingCities ? t.common.loading : currentCity?.name ?? t.planner?.cityFallback ?? 'Select a city'}
          </p>
          {!currentCity?.slug ? (
            <p className="text-xs text-white/50">
              {t.planner?.cityMissing ?? 'Choose a city to enable the planner.'}
            </p>
          ) : null}
        </div>
        <CitySwitcher variant="form" align="right" testId="city-switcher-planner" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* Origin Search */}
        <div className="space-y-2">
          <label htmlFor="origin-search" className="block text-sm font-semibold text-white">
            <span className="text-pink-400">1.</span> {t.planner.step2?.replace("2. ", "") || "Origin"}
          </label>
          <StopSearchField
            id="origin-search"
            query={originQuery}
            placeholder={t.planner.originStop || "Search origin stop"}
            stops={stops}
            selectedId={originStopId}
            disabled={!stops.length}
            dataTestId="origin-search"
            onQueryChange={setOriginQuery}
            onSelectStop={(stop) => onOriginChange(String(stop.id))}
          />
          <select
            id="origin-select"
            aria-label="Origin stop"
            value={originStopId}
            onChange={(event) => onOriginChange(event.target.value)}
            disabled={!stopOptions.length}
            className="absolute h-px w-px overflow-hidden opacity-0"
            style={{ pointerEvents: "none" }}
            tabIndex={-1}
          >
            <option value="">{t.planner.noStops || "No stops"}</option>
            {stopOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Swap Button (desktop) */}
        <div className="hidden items-center justify-center pt-8 lg:flex">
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
        
        {/* Destination Search */}
        <div className="space-y-2">
          <label htmlFor="destination-search" className="block text-sm font-semibold text-white">
            <span className="text-pink-400">2.</span> {t.planner.step3?.replace("3. ", "") || "Destination"}
          </label>
          <StopSearchField
            id="destination-search"
            query={destinationQuery}
            placeholder={t.planner.destinationStop || "Search destination stop"}
            stops={destinationStops}
            selectedId={destinationStopId}
            disabled={!stops.length}
            dataTestId="destination-search"
            onQueryChange={setDestinationQuery}
            onSelectStop={(stop) => onDestinationChange(String(stop.id))}
          />
          <select
            id="destination-select"
            aria-label="Destination stop"
            value={destinationStopId}
            onChange={(event) => onDestinationChange(event.target.value)}
            disabled={!stopOptions.length}
            className="absolute h-px w-px overflow-hidden opacity-0"
            style={{ pointerEvents: "none" }}
            tabIndex={-1}
          >
            <option value="">{t.planner.noStops || "No stops"}</option>
            {stopOptions
              .filter((option) => option.value !== originStopId)
              .map((option) => (
                <option key={option.value} value={option.value}>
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
