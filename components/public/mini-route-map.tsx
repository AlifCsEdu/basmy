"use client"

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import 'leaflet/dist/leaflet.css'
import L, { LatLngTuple, Map as LeafletMap, Polyline as LeafletPolyline, Marker as LeafletMarker } from 'leaflet'

export type StopPoint = {
  id: number
  name: string
  code?: string | null
  latitude?: number | null
  longitude?: number | null
  routes?: string[]
}

export type MiniRouteMapProps = {
  // Support both older prop names (originStop/destinationStop/routeStops)
  // and newer prop names (origin/destination). Component normalizes below.
  origin?: StopPoint
  destination?: StopPoint
  originStop?: StopPoint
  destinationStop?: StopPoint
  routeStops?: StopPoint[]
  routeSegments?: Array<{
    type: 'ride' | 'transfer'
    label: string
    color: string
    stops: StopPoint[]
  }>
  walkingSegments?: Array<{
    from: StopPoint
    to: StopPoint
    minutes?: number
  }>
  allStops?: StopPoint[]
  className?: string
  isLoading?: boolean
  onSelectOrigin?: (stopId: number) => void
  onSelectDestination?: (stopId: number) => void
  labels?: Partial<MapLabels>
  refreshKey?: number
  citySlug?: string
}

export type MapLabels = {
  setOrigin: string
  setDestination: string
  viewStop: string
  routesHeading: string
  routesEmpty: string
  copyStopCode: string
  copied: string
}

const DEFAULT_POLYLINE: LatLngTuple[] = [
  [6.1185, 102.2368],
  [6.1314, 102.2521],
  [6.1416, 102.2739],
]

const markerIcon = L.divIcon({
  className: '',
  html: '<div style="display:flex;align-items:center;justify-content:center;height:16px;width:16px;border-radius:9999px;background:rgba(248,250,252,0.95);box-shadow:0 6px 12px rgba(14,116,144,0.25);"><span style="display:block;height:8px;width:8px;border-radius:9999px;background:#38bdf8;"></span></div>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
  popupAnchor: [0, -10],
})

const originIcon = L.divIcon({
  className: '',
  html: '<div style="display:flex;align-items:center;justify-content:center;height:24px;width:24px;border-radius:9999px;background:#10b981;box-shadow:0 10px 20px rgba(5,150,105,0.35);border:3px solid rgba(255,255,255,0.85);"><span style="display:block;height:8px;width:8px;border-radius:9999px;background:white;"></span></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -14],
})

const destinationIcon = L.divIcon({
  className: '',
  html: '<div style="display:flex;align-items:center;justify-content:center;height:24px;width:24px;border-radius:9999px;background:#ec4899;box-shadow:0 10px 20px rgba(236,72,153,0.35);border:3px solid rgba(255,255,255,0.85);"><span style="display:block;height:8px;width:8px;border-radius:9999px;background:white;"></span></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
  popupAnchor: [0, -14],
})

const pinkStopIcon = L.divIcon({
  className: 'custom-stop-icon',
  html: '<div style="width: 10px; height: 10px; background: #ec4899; border: 2px solid #fff; border-radius: 50%; box-shadow: 0 2px 8px rgba(236,72,153,0.4);"></div>',
  iconSize: [10, 10],
  iconAnchor: [5, 5],
})

const selectedStopIcon = L.divIcon({
  className: '',
  html: '<div style="display:flex;align-items:center;justify-content:center;height:18px;width:18px;border-radius:9999px;background:#f472b6;box-shadow:0 10px 20px rgba(236,72,153,0.45);border:2px solid rgba(255,255,255,0.9);"><span style=\"display:block;height:10px;width:10px;border-radius:9999px;background:white;\"></span></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
  popupAnchor: [0, -12],
})

const routeStopIcon = L.divIcon({
  className: '',
  html: '<div style="width:12px;height:12px;border-radius:9999px;background:#f472b6;border:2px solid #fff;box-shadow:0 6px 12px rgba(236,72,153,0.25);"></div>',
  iconSize: [12, 12],
  iconAnchor: [6, 6],
  popupAnchor: [0, -10],
})

export default function MiniRouteMap({
  origin: originProp,
  destination: destinationProp,
  originStop,
  destinationStop,
  routeStops,
  routeSegments = [],
  walkingSegments = [],
  allStops = [],
  className,
  isLoading = false,
  onSelectOrigin,
  onSelectDestination,
  labels,
  refreshKey,
  citySlug,
}: MiniRouteMapProps) {
  // Normalize incoming prop names to legacy/new shape for internal usage
  const origin = originProp ?? originStop ?? undefined
  const destination = destinationProp ?? destinationStop ?? undefined
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<LeafletMap | null>(null)
  const polylineRef = useRef<LeafletPolyline | null>(null)
  const segmentPolylinesRef = useRef<LeafletPolyline[]>([])
  const walkingPolylinesRef = useRef<LeafletPolyline[]>([])
  const markersRef = useRef<LeafletMarker[]>([])
  const stopMarkersRef = useRef<LeafletMarker[]>([])
  const [selectedStopId, setSelectedStopId] = useState<number | null>(null)
  const [copiedStopId, setCopiedStopId] = useState<number | null>(null)

  const defaultLabels: MapLabels = {
    setOrigin: 'Set as origin',
    setDestination: 'Set as destination',
    viewStop: 'View stop page',
    routesHeading: 'Routes serving this stop',
    routesEmpty: 'No routes recorded for this stop yet.',
    copyStopCode: 'Copy stop code',
    copied: 'Copied!'
  }

  const mergedLabels = useMemo<MapLabels>(() => ({ ...defaultLabels, ...(labels ?? {}) }), [labels])

  const detectInteractionMode = () => {
    if (typeof window === 'undefined') return 'mouse'
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
    if (/playwright|headless/i.test(ua)) {
      return 'mouse'
    }
    const coarse = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)').matches : false
    const fine = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)').matches : false
    const maxTouchPoints = typeof navigator !== 'undefined' && 'maxTouchPoints' in navigator ? navigator.maxTouchPoints : 0
    if (maxTouchPoints > 0 || (coarse && !fine)) {
      return 'touch'
    }
    return 'mouse'
  }

  const [isReady, setIsReady] = useState(false)
  const [interactionMode, setInteractionMode] = useState<'touch' | 'mouse'>(() => detectInteractionMode())
  const zoomControlRef = useRef<L.Control.Zoom | null>(null)
  const fitControlRef = useRef<L.Control | null>(null)
  const fitToContentRef = useRef<() => void>(() => {})

  const markerData = useMemo(() => {
    const data: { position: LatLngTuple; label: string; type: 'origin' | 'destination' }[] = []
    if (typeof origin?.latitude === 'number' && typeof origin?.longitude === 'number') {
      data.push({ position: [origin.latitude, origin.longitude], label: origin.name, type: 'origin' })
    }
    if (typeof destination?.latitude === 'number' && typeof destination?.longitude === 'number') {
      data.push({ position: [destination.latitude, destination.longitude], label: destination.name, type: 'destination' })
    }
    return data
  }, [origin, destination])

  const segmentCoordinateSets = useMemo<LatLngTuple[][]>(() => {
    if (!routeSegments.length) return []
    return routeSegments
      .map((segment) =>
        segment.stops
          .filter((stop) => typeof stop.latitude === 'number' && typeof stop.longitude === 'number')
          .map((stop) => [stop.latitude!, stop.longitude!] as LatLngTuple)
      )
      .filter((coords) => coords.length >= 2)
  }, [routeSegments])

  const routePolyline = useMemo<LatLngTuple[]>(() => {
    if (segmentCoordinateSets.length) {
      return segmentCoordinateSets.flat()
    }
    if (Array.isArray(routeStops) && routeStops.length) {
      const pts = routeStops
        .filter((s) => typeof s.latitude === 'number' && typeof s.longitude === 'number')
        .map((s) => [s.latitude!, s.longitude!] as LatLngTuple)
      if (pts.length >= 2) return pts
    }
    if (markerData.length >= 2) {
      return markerData.map((marker) => marker.position)
    }
    return DEFAULT_POLYLINE
  }, [segmentCoordinateSets, routeStops, markerData])

  const selectedStop = useMemo(() => {
    if (!allStops || !allStops.length || selectedStopId == null) return null
    return allStops.find((stop) => stop.id === selectedStopId) ?? null
  }, [allStops, selectedStopId])

  const handleStopSelection = useCallback(
    (stop: StopPoint) => {
      if (typeof stop.latitude === 'number' && typeof stop.longitude === 'number') {
        setSelectedStopId(stop.id)
        try {
          mapRef.current?.panTo([stop.latitude, stop.longitude], { animate: true, duration: 0.4 })
        } catch (error) {
          console.warn('[MiniRouteMap] panTo failed', error)
        }
      }
    },
    []
  )

  const handleCopyStopCode = useCallback(async (stop: StopPoint) => {
    if (!stop.code) return
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(stop.code)
        setCopiedStopId(stop.id)
        setTimeout(() => setCopiedStopId((current) => (current === stop.id ? null : current)), 2000)
      }
    } catch (error) {
      console.warn('[MiniRouteMap] Failed to copy stop code', error)
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const update = () => setInteractionMode(detectInteractionMode())
    update()

    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null
    mq?.addEventListener('change', update)
    window.addEventListener('touchstart', update, { passive: true })
    window.addEventListener('mousemove', update, { passive: true })
    window.addEventListener('resize', update)

    return () => {
      mq?.removeEventListener('change', update)
      window.removeEventListener('touchstart', update)
      window.removeEventListener('mousemove', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    if (!isReady || !containerRef.current || mapRef.current) {
      return
    }

    const map = L.map(containerRef.current, {
      attributionControl: false,
      zoomControl: false,
      scrollWheelZoom: interactionMode === 'mouse',
      dragging: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    mapRef.current = map
    map.setView(DEFAULT_POLYLINE[0], 13)

    if (!zoomControlRef.current) {
      zoomControlRef.current = L.control.zoom({ position: 'bottomright' }).addTo(map)
    }

    if (!fitControlRef.current) {
      const FitControl = L.Control.extend({
        onAdd() {
          const container = L.DomUtil.create('div', 'leaflet-control leaflet-bar !border-white/20 !bg-slate-900/90 backdrop-blur-sm')
          const button = L.DomUtil.create(
            'button',
            '!m-0 !border-none !bg-transparent !text-white/80 hover:!text-white hover:!bg-slate-800/80 px-3 py-2 text-xs font-semibold uppercase tracking-[0.2em] flex items-center gap-2',
            container
          )
          button.type = 'button'
          button.title = 'Fit to selection'
          button.innerHTML =
            '<span style="display:inline-flex;align-items:center;gap:6px"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M5.75 3a.75.75 0 0 1 .75.75V5h7V3.75a.75.75 0 1 1 1.5 0v1.5c0 .414-.336.75-.75.75h-9a.75.75 0 0 1-.75-.75V3.75A.75.75 0 0 1 5.75 3Zm8.5 14a.75.75 0 0 1-.75-.75V15h-7v1.25a.75.75 0 0 1-1.5 0v-1.5c0-.414.336-.75.75-.75h9c.414 0 .75.336.75.75v1.5a.75.75 0 0 1-.75.75ZM3 8.75A.75.75 0 0 1 3.75 8h1.5c.414 0 .75.336.75.75v2.5A.75.75 0 0 1 5.25 12h-1.5A.75.75 0 0 1 3 11.25v-2.5Zm12.5 0c0-.414.336-.75.75-.75h1.5a.75.75 0 0 1 .75.75v2.5a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75v-2.5Z" clip-rule="evenodd"/></svg><span>FIT</span></span>'
          L.DomEvent.disableClickPropagation(button)
          L.DomEvent.on(button, 'click', (event) => {
            L.DomEvent.stopPropagation(event)
            fitToContentRef.current?.()
          })
          return container
        },
        onRemove() {
          // noop
        },
      })

      fitControlRef.current = new FitControl({ position: 'bottomright' })
      fitControlRef.current.addTo(map)
    }

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize()
    })
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      if (fitControlRef.current) {
        map.removeControl(fitControlRef.current)
        fitControlRef.current = null
      }
      if (zoomControlRef.current) {
        map.removeControl(zoomControlRef.current)
        zoomControlRef.current = null
      }
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [isReady, interactionMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (interactionMode === 'mouse') {
      map.scrollWheelZoom.enable()
      map.keyboard.enable()
      map.dragging.enable()
      map.touchZoom.enable()
      zoomControlRef.current?.getContainer()?.classList.remove('hidden')
    } else {
      map.scrollWheelZoom.disable()
      map.keyboard.disable()
      map.dragging.enable()
      map.touchZoom.enable()
      zoomControlRef.current?.getContainer()?.classList.add('hidden')
    }
  }, [interactionMode])

  useEffect(() => {
    const map = mapRef.current
    if (!map) {
      return
    }

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = []

    polylineRef.current?.remove()
    polylineRef.current = null

    segmentPolylinesRef.current.forEach((poly) => poly.remove())
    segmentPolylinesRef.current = []

    walkingPolylinesRef.current.forEach((poly) => poly.remove())
    walkingPolylinesRef.current = []

    stopMarkersRef.current.forEach((marker) => marker.remove())
    stopMarkersRef.current = []

    // Render all stops as small pink circles, but highlight stops that are part of the current route
    if (allStops && allStops.length) {
      const routeStopIds = new Set<number>(
        Array.isArray(routeStops) ? routeStops.filter((s) => typeof s.id === 'number').map((s) => s.id) : []
      )

      stopMarkersRef.current = allStops
        .filter((stop) => typeof stop.latitude === 'number' && typeof stop.longitude === 'number')
        .map((stop) => {
          const isRouteStop = routeStopIds.has(stop.id)
          const markerIcon = selectedStopId != null && stop.id === selectedStopId ? selectedStopIcon : isRouteStop ? routeStopIcon : pinkStopIcon
          const marker = L.marker([stop.latitude!, stop.longitude!], {
            icon: markerIcon,
            title: stop.name,
          }).addTo(map)
          marker.bindTooltip(stop.name, { permanent: false, direction: 'top' })
          marker.on('click', () => handleStopSelection(stop))
          return marker
        })
    }

    if (markerData.length) {
      markersRef.current = markerData.map(({ position, label, type }) => {
        const icon = type === 'origin' ? originIcon : type === 'destination' ? destinationIcon : markerIcon
        const marker = L.marker(position, { icon, title: label }).addTo(map)
        marker.bindTooltip(label, { permanent: false })
        return marker
      })
    }

    if (segmentCoordinateSets.length) {
      segmentPolylinesRef.current = segmentCoordinateSets
        .map((coords, index) => {
          const color = routeSegments[index]?.color ?? '#38bdf8'
          const polyline = L.polyline(coords, {
            color,
            weight: 5,
            opacity: 0.9,
            className: 'planner-route-line-segment',
          }).addTo(map)
          const label = routeSegments[index]?.label
          if (label) {
            polyline.bindTooltip(label, { permanent: false })
          }
          return polyline
        })
        .filter((polyline): polyline is LeafletPolyline => Boolean(polyline))

      walkingPolylinesRef.current = walkingSegments
        .map((segment) => {
          if (
            typeof segment.from.latitude !== 'number' ||
            typeof segment.from.longitude !== 'number' ||
            typeof segment.to.latitude !== 'number' ||
            typeof segment.to.longitude !== 'number'
          ) {
            return null
          }
          return L.polyline(
            [
              [segment.from.latitude, segment.from.longitude],
              [segment.to.latitude, segment.to.longitude],
            ],
            {
              color: '#facc15',
              weight: 4,
              opacity: 0.85,
              dashArray: '8,8',
              className: 'planner-route-walk',
            }
          ).addTo(map)
        })
        .filter((polyline): polyline is LeafletPolyline => Boolean(polyline))
    }

    const line = !segmentCoordinateSets.length
      ? L.polyline(routePolyline, {
          color: routePolyline.length >= 2 ? '#38bdf8' : markerData.length >= 2 ? '#38bdf8' : '#6366f1',
          weight: 5,
          opacity: 0.85,
          className: 'planner-route-line',
        }).addTo(map)
      : null
    polylineRef.current = line

    const fitToContent = () => {
      if (segmentPolylinesRef.current.length) {
        const bounds = segmentPolylinesRef.current.reduce((acc, seg) => acc.extend(seg.getBounds()), segmentPolylinesRef.current[0].getBounds())
        walkingPolylinesRef.current.forEach((walk) => bounds.extend(walk.getBounds()))
        map.fitBounds(bounds, { padding: [30, 30] })
      } else if (line && routePolyline.length >= 2) {
        map.fitBounds(line.getBounds(), { padding: [30, 30] })
      } else if (markerData.length >= 2) {
        const bounds = L.latLngBounds(markerData.map((m) => m.position))
        map.fitBounds(bounds, { padding: [30, 30] })
      } else if (markerData.length === 1) {
        map.setView(markerData[0].position, 15)
      } else if (stopMarkersRef.current.length) {
        const bounds = L.latLngBounds(stopMarkersRef.current.map((marker) => marker.getLatLng()))
        map.fitBounds(bounds, { padding: [40, 40] })
      } else {
        map.setView(DEFAULT_POLYLINE[0], 13)
      }
    }

    fitToContentRef.current = fitToContent
    fitToContent()
    try {
      map.invalidateSize()
      // Re-invalidate a short time later to handle animations/transition timing
      setTimeout(() => {
        try {
          map.invalidateSize()
        } catch (err) {
          // ignore
        }
      }, 300)
    } catch (err) {
      // ignore
    }
  }, [routePolyline, markerData, allStops, selectedStopId, handleStopSelection, segmentCoordinateSets, walkingSegments, routeStops, routeSegments])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsReady(true)
    }
  }, [])

  // Allow external components to request a map reflow by changing refreshKey.
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (typeof refreshKey === 'undefined') return
    const map = mapRef.current
    if (!map) return
    try {
      map.invalidateSize()
      setTimeout(() => {
        try {
          map.invalidateSize()
        } catch (err) {
          // ignore
        }
      }, 250)
    } catch (err) {
      // ignore
    }
  }, [refreshKey])

  if (!isReady) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-2xl border border-white/10 bg-slate-950/80 text-xs text-white/60">
        Loading map preview…
      </div>
    )
  }

  const baseWrapper = 'relative w-full rounded-2xl border border-white/10'
  const wrapperClasses = className ? `${baseWrapper} ${className} min-h-[220px]` : `${baseWrapper} h-48`

  return (
    <div className={wrapperClasses}>
      <div ref={containerRef} className="absolute inset-0 overflow-hidden rounded-2xl" />
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 rounded-2xl bg-slate-950/70 backdrop-blur-sm">
          <div className="absolute inset-0 animate-pulse bg-[radial-gradient(circle_at_top,#1d4ed8_0%,transparent_45%),radial-gradient(circle_at_bottom,#ec4899_0%,transparent_45%)] opacity-70" />
        </div>
      )}
      {selectedStop ? (
        <div className="pointer-events-auto absolute bottom-4 left-1/2 z-[600] w-[min(90%,28rem)] -translate-x-1/2 rounded-2xl border border-white/10 bg-slate-950/90 p-5 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-semibold text-white">{selectedStop.name}</h3>
              {selectedStop.code ? (
                <button
                  type="button"
                  onClick={() => handleCopyStopCode(selectedStop)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/70 transition hover:border-white/20 hover:text-white"
                >
                  <span>{selectedStop.code}</span>
                  <span className="uppercase tracking-[0.2em] text-white/40">
                    {copiedStopId === selectedStop.id ? mergedLabels.copied : mergedLabels.copyStopCode}
                  </span>
                </button>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setSelectedStopId(null)}
              className="rounded-full border border-white/10 bg-white/5 p-2 text-white/70 transition hover:border-white/20 hover:text-white"
              aria-label="Close stop details"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                onSelectOrigin?.(selectedStop.id)
                setSelectedStopId(null)
              }}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-500/90 px-4 py-2 text-xs font-semibold text-emerald-950 shadow-lg transition hover:bg-emerald-400"
            >
              {mergedLabels.setOrigin}
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectDestination?.(selectedStop.id)
                setSelectedStopId(null)
              }}
              className="inline-flex items-center gap-2 rounded-full bg-sky-500/90 px-4 py-2 text-xs font-semibold text-sky-950 shadow-lg transition hover:bg-sky-400"
            >
              {mergedLabels.setDestination}
            </button>
            <Link
              href={`/stops/${selectedStop.id}`}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-white/35 hover:text-white"
            >
              {mergedLabels.viewStop}
            </Link>
          </div>

          <div className="mt-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-white/40">{mergedLabels.routesHeading}</p>
              {selectedStop.routes && selectedStop.routes.length ? (
                <span className="text-xs text-white/50">{selectedStop.routes.length}</span>
              ) : null}
            </div>
            {selectedStop.routes && selectedStop.routes.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedStop.routes.map((routeCode) => {
                  const chip = (
                    <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
                      {routeCode}
                    </span>
                  )
                  return citySlug ? (
                    <Link
                      key={`${selectedStop.id}-${routeCode}`}
                      href={`/cities/${citySlug}/routes/${routeCode}`}
                      className="transition hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/20"
                    >
                      {chip}
                    </Link>
                  ) : (
                    <span key={`${selectedStop.id}-${routeCode}`}>{chip}</span>
                  )
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/50">{mergedLabels.routesEmpty}</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
