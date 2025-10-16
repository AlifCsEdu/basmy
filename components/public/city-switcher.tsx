"use client"

import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useCity } from '@/lib/context/city-context'

type CitySwitcherProps = {
  variant?: 'header' | 'form'
  align?: 'left' | 'right'
  size?: 'sm' | 'md'
  testId?: string
}

export function CitySwitcher({ variant = 'header', align = 'left', size = 'md', testId }: CitySwitcherProps) {
  const { cities, currentCity, loading, selectCity } = useCity()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const filteredCities = useMemo(() => {
    if (!query.trim()) return cities
    const normalized = query.trim().toLowerCase()
    return cities.filter((city) => city.name.toLowerCase().includes(normalized) || city.slug.toLowerCase().includes(normalized))
  }, [cities, query])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (!containerRef.current) return
      if (!containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
    } else {
      document.removeEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  useEffect(() => {
    if (!open) return
    const timeout = setTimeout(() => inputRef.current?.focus(), 150)
    return () => clearTimeout(timeout)
  }, [open])

  const baseButtonClasses =
    variant === 'header'
      ? 'inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 backdrop-blur px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.35em] text-white/70 transition hover:border-pink-500/30 hover:text-white'
      : 'inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-white/70 transition hover:border-pink-500/30 hover:bg-white/15 hover:text-white'

  const sizeClass = size === 'sm' ? 'text-[10px] px-2.5 py-1' : ''

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        className={`${baseButtonClasses} ${sizeClass}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={open}
        data-testid={testId}
      >
        <span className="inline-flex h-2 w-2 rounded-full bg-pink-400" />
        {currentCity ? currentCity.name : loading ? 'Loading cities…' : 'Select city'}
        <svg
          className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className={`absolute z-50 mt-3 w-64 overflow-hidden rounded-2xl border border-white/15 bg-slate-950/95 shadow-2xl shadow-black/40 backdrop-blur ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            <div className="border-b border-white/10 px-4 pb-3 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-white/50">Switch City</p>
              <div className="mt-3">
                <input
                  ref={inputRef}
                  type="search"
                  placeholder="Search city…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/8 px-3 py-2 text-sm text-white/85 outline-none ring-0 transition focus:border-pink-400/50 focus:ring-2 focus:ring-pink-500/30"
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto">
              {loading ? (
                <p className="px-4 py-3 text-xs text-white/60">Loading cities...</p>
              ) : filteredCities.length ? (
                filteredCities.map((city) => {
                  const active = currentCity?.slug === city.slug
                  return (
                    <button
                      key={city.slug}
                      type="button"
                      onClick={() => {
                        selectCity(city.slug)
                        setOpen(false)
                        setQuery('')
                      }}
                      data-testid={`city-option-${testId ?? 'default'}`}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition ${
                        active
                          ? 'bg-pink-500/15 text-white'
                          : 'text-white/75 hover:bg-pink-500/10 hover:text-white'
                      }`}
                    >
                      <span>{city.name}</span>
                      {active ? (
                        <svg className="h-4 w-4 text-pink-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      ) : null}
                    </button>
                  )
                })
              ) : (
                <p className="px-4 py-3 text-xs text-white/50">No cities match that search.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
