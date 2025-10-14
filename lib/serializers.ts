import { ensureNumber } from '@/lib/utils/format'

export type StopRecord = {
  id: number
  cityId: number
  code: string | null
  name: string
  latitude: number | string
  longitude: number | string
  location?: string | null
  servingRoutes: string[]
  facilities: string[]
  active: boolean
  createdAt?: Date | string | null
  updatedAt?: Date | string | null
}

export type RouteRecord = {
  id: string
  cityId: number
  code: string
  name: string
  directionId: number
  directionName: string
  originStop?: string | null
  destinationStop?: string | null
  stopCount?: number | null
  distanceMeters?: number | null
  geometry?: unknown
  color?: string | null
  active?: boolean
  createdAt?: Date | string | null
  updatedAt?: Date | string | null
}

export type RouteStopRecord = {
  id: string
  routeId: string
  stopId: number
  sequence: number
  travelTimeToNext?: number | null
  createdAt?: Date | string | null
  stop: StopRecord
  route?: RouteRecord
}

export type ScheduleRecord = {
  id: string
  cityId: number
  routeCode: string
  routeName: string
  dayDescription: string
  pairedType?: string | null
  directionName: string
  departureTime: string
  allTimes?: string | null
  scheduleImage?: string | null
  active: boolean
  createdAt?: Date | string | null
}

export type RouteWithRelations = RouteRecord & {
  routeStops: (RouteStopRecord & { route: RouteRecord })[]
  schedules: ScheduleRecord[]
}

export type StopSummary = ReturnType<typeof serializeStop>
export type RouteSummary = ReturnType<typeof serializeRoute>
export type RouteStopSummary = ReturnType<typeof serializeRouteStop>
export type ScheduleSummary = ReturnType<typeof serializeSchedule>

function toIsoOrNull(value?: Date | string | null) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.valueOf())) return null
  return date.toISOString()
}

export function serializeStop(stop: StopRecord) {
  return {
    id: stop.id,
    cityId: stop.cityId,
    code: stop.code,
    name: stop.name,
    latitude: ensureNumber(stop.latitude),
    longitude: ensureNumber(stop.longitude),
    location: stop.location ?? null,
    servingRoutes: stop.servingRoutes,
    facilities: stop.facilities,
    active: stop.active,
    createdAt: toIsoOrNull(stop.createdAt),
    updatedAt: toIsoOrNull(stop.updatedAt),
  }
}

export function serializeRoute(route: RouteRecord) {
  return {
    id: route.id,
    cityId: route.cityId,
    code: route.code,
    name: route.name,
    directionId: route.directionId,
    directionName: route.directionName,
    originStop: route.originStop ?? null,
    destinationStop: route.destinationStop ?? null,
    stopCount: route.stopCount ?? null,
    distanceMeters: route.distanceMeters ?? null,
    geometry: route.geometry ?? null,
    color: route.color ?? null,
    active: route.active ?? true,
    createdAt: toIsoOrNull(route.createdAt),
    updatedAt: toIsoOrNull(route.updatedAt),
  }
}

export function serializeCity(city: { id: number; slug: string; name: string; active?: boolean }) {
  const base = {
    id: city.id,
    slug: city.slug,
    name: city.name,
  }
  return city.active === undefined ? base : { ...base, active: city.active }
}

export function serializeRouteStop(routeStop: RouteStopRecord) {
  return {
    id: routeStop.id,
    routeId: routeStop.routeId,
    stopId: routeStop.stopId,
    sequence: routeStop.sequence,
    travelTimeToNext: routeStop.travelTimeToNext ?? null,
    createdAt: toIsoOrNull(routeStop.createdAt),
    stop: serializeStop(routeStop.stop),
  }
}

export function serializeSchedule(schedule: ScheduleRecord) {
  const allTimes = schedule.allTimes
    ? schedule.allTimes.split(',').map((time: string) => time.trim()).filter(Boolean)
    : [schedule.departureTime]

  return {
    id: schedule.id,
    cityId: schedule.cityId,
    routeCode: schedule.routeCode,
    routeName: schedule.routeName,
    dayDescription: schedule.dayDescription,
    pairedType: schedule.pairedType ?? null,
    directionName: schedule.directionName,
    departureTime: schedule.departureTime,
    allTimes,
    scheduleImage: schedule.scheduleImage ?? null,
    active: schedule.active,
    createdAt: toIsoOrNull(schedule.createdAt),
  }
}

export function serializeRouteWithRelations(route: RouteWithRelations) {
  return {
    ...serializeRoute(route),
    stops: route.routeStops.map(serializeRouteStop),
    schedules: route.schedules.map(serializeSchedule),
  }
}

export function serializeRouteWithStopMeta(routeStop: RouteStopRecord & { route: RouteRecord }) {
  const route = serializeRoute(routeStop.route)
  return {
    ...route,
    sequence: routeStop.sequence,
    travelTimeToNext: routeStop.travelTimeToNext ?? null,
  }
}
