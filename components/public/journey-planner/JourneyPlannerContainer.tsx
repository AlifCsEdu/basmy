'use client'

import { useState, useEffect } from 'react'
import { SearchForm } from './SearchForm'
import { ResultsTabs } from './ResultsTabs'
import dynamic from 'next/dynamic'
const StickyMap = dynamic(() => import('./StickyMap').then(mod => mod.StickyMap), { ssr: false })
import type { City, StopOption, JourneyDirectPlan, JourneyTransferPlan } from './types'

export function JourneyPlannerContainer() {
  const [cities, setCities] = useState<City[]>([])
  const [stops, setStops] = useState<StopOption[]>([])
  const [selectedCity, setSelectedCity] = useState<string>('')
  const [origin, setOrigin] = useState<string>('')
  const [destination, setDestination] = useState<string>('')
  const [directPlans, setDirectPlans] = useState<JourneyDirectPlan[]>([])
  const [transferPlans, setTransferPlans] = useState<JourneyTransferPlan[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingCities, setLoadingCities] = useState(true)
  const [error, setError] = useState<string>('')
  const [hasSearched, setHasSearched] = useState(false)
  const [activeTab, setActiveTab] = useState<'direct' | 'transfer'>('direct')
  const [selectedRoute, setSelectedRoute] = useState<{ code: string; stops: StopOption[] } | undefined>()

  useEffect(() => {
    const abortController = new AbortController()
    
    async function fetchCities() {
      try {
        const res = await fetch('/api/cities', { signal: abortController.signal })
        if (!res.ok) throw new Error('Failed to fetch cities')
        const raw = await res.json()
        
        // Support multiple response shapes:
        // - Array of cities
        // - { cities: [...] }
        // - { success: true, data: { cities: [...] } } (successJson wrapper)
        const payload = Array.isArray(raw) ? raw : raw?.cities ?? raw?.data?.cities ?? []
        const citiesArray = Array.isArray(payload) ? payload : []
        setCities(citiesArray)
        
        if (citiesArray.length > 0) {
          setSelectedCity(citiesArray[0].slug)
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return
        console.error('Error fetching cities:', err)
        setError('Failed to load cities')
      } finally {
        setLoadingCities(false)
      }
    }
    
    fetchCities()
    return () => abortController.abort()
  }, [])

  useEffect(() => {
    if (!selectedCity) return
    
    const abortController = new AbortController()

    async function fetchStops() {
      try {
        const res = await fetch(`/api/${selectedCity}/stops`, { signal: abortController.signal })
        if (!res.ok) throw new Error('Failed to fetch stops')
        const raw = await res.json()
        
        // Support multiple response shapes:
        // - Array of stops
        // - { stops: [...] }
        // - { success: true, data: { stops: [...] } }
        const payload = Array.isArray(raw) ? raw : raw?.stops ?? raw?.data?.stops ?? []
        const stopsArray = Array.isArray(payload) ? payload : []
        setStops(stopsArray)
        
        // Auto-select first two stops if available
        if (stopsArray.length >= 2) {
          setOrigin(stopsArray[0].id.toString())
          setDestination(stopsArray[1].id.toString())
        }
      } catch (err: any) {
        if (err.name === 'AbortError') return
        console.error('Error fetching stops:', err)
        setError('Failed to load stops')
      }
    }
    
    fetchStops()
    return () => abortController.abort()
  }, [selectedCity])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedCity || !origin || !destination) {
      setError('Please select city, origin, and destination')
      return
    }

    if (origin === destination) {
      setError('Origin and destination must be different')
      return
    }

    setLoading(true)
    setError('')
    setHasSearched(true)

    try {
      const res = await fetch(`/api/${selectedCity}/journey-planner`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Include both legacy and new keys for a smooth transition
          originStopId: parseInt(origin),
          destinationStopId: parseInt(destination),
          originId: parseInt(origin),
          destinationId: parseInt(destination),
        }),
      })

      if (!res.ok) throw new Error('Failed to search routes')

      const payload = await res.json()
      const data = payload?.data ?? payload
      const journey = data?.journey ?? data

      const direct = Array.isArray(journey?.direct)
        ? journey.direct
        : Array.isArray(data?.directRoutes)
        ? data.directRoutes
        : []

      const transfer = Array.isArray(journey?.transfer)
        ? journey.transfer
        : Array.isArray(data?.transferRoutes)
        ? data.transferRoutes
        : []

      setDirectPlans(direct)
      setTransferPlans(transfer)

      // Auto-switch to transfers tab if no direct routes
      if (direct.length === 0 && transfer.length > 0) {
        setActiveTab('transfer')
      } else {
        setActiveTab('direct')
      }
    } catch (err) {
      console.error('Error searching routes:', err)
      setError('Failed to find routes. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSwapStops = () => {
    const temp = origin
    setOrigin(destination)
    setDestination(temp)
  }

  const formatMinutes = (minutes: number): string => {
    if (minutes < 60) return `${minutes} min`
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  }

  const originStop = stops.find(s => s.id.toString() === origin)
  const destinationStop = stops.find(s => s.id.toString() === destination)
  const hasResults = hasSearched && !loading && (directPlans.length > 0 || transferPlans.length > 0)

  return (
    <section className="surface-card overflow-hidden p-6 sm:p-8">
      <header className="mb-8">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-pink-500/20 bg-pink-500/10 px-3 py-1 text-sm">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pink-500" />
          <span className="text-pink-300">Quick Planner</span>
        </div>
        <h2 className="mb-2 text-3xl font-bold">Plan Your Journey</h2>
        <p className="text-white/60">Find the best bus routes between any two stops</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <SearchForm
            cities={cities}
            stops={stops}
            citySlug={selectedCity}
            originStopId={origin}
            destinationStopId={destination}
            onCityChange={setSelectedCity}
            onOriginChange={setOrigin}
            onDestinationChange={setDestination}
            onSwapStops={handleSwapStops}
            onSubmit={handleSubmit}
            isLoading={loading}
            isLoadingCities={loadingCities}
            error={error}
          />

          {hasSearched && !loading && (directPlans.length > 0 || transferPlans.length > 0) && (
            <ResultsTabs
              directPlans={directPlans}
              transferPlans={transferPlans}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              formatMinutes={formatMinutes}
              onSelectRoute={(route) => setSelectedRoute({ code: route.code, stops: route.stops as StopOption[] })}
            />
          )}

          {hasSearched && !loading && directPlans.length === 0 && transferPlans.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-8 text-center">
              <svg className="mx-auto h-12 w-12 text-white/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M12 12h.01M12 12h.01M12 12h.01M12 12h.01" />
              </svg>
              <p className="mt-4 text-white/60">No routes found between these stops</p>
              <p className="mt-2 text-sm text-white/40">Try selecting different stops</p>
            </div>
          )}

          {loading && (
            <div className="space-y-4">
              <div className="h-24 animate-pulse rounded-lg bg-white/5" />
              <div className="h-24 animate-pulse rounded-lg bg-white/5" />
              <div className="h-24 animate-pulse rounded-lg bg-white/5" />
            </div>
          )}
        </div>

        {/* Desktop Map */}
        <div className="hidden lg:block">
          <StickyMap
            originStop={originStop}
            destinationStop={destinationStop}
            allStops={stops}
            selectedRoute={selectedRoute}
            hasResults={hasResults}
          />
        </div>
      </div>

      {/* Mobile Map */}
      <div className="mt-8 lg:hidden">
        <StickyMap
          originStop={originStop}
          destinationStop={destinationStop}
          allStops={stops}
          selectedRoute={selectedRoute}
          hasResults={hasResults}
        />
      </div>
    </section>
  )
}