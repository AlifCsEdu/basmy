import { resolveCity, validateStopId } from '@/lib/api/helpers'
import { errorJson, successJson } from '@/lib/api/response'
import { getStopWithDetails } from '@/lib/db/stop'
import { getSchedulesForRouteDirection } from '@/lib/db/schedule'
import { serializeCity, serializeRouteWithStopMeta, serializeStop, type RouteRecord, type RouteStopRecord, type StopRecord } from '@/lib/serializers'
import { computeUpcomingDepartures } from '@/lib/schedules'
import type { NextRequest } from 'next/server'

interface Params {
  city: string
  stopId: string
}

export async function GET(request: NextRequest, context: { params: Promise<Params> }) {
  const { city, stopId } = await context.params
  const cityResult = await resolveCity(city)
  if (!cityResult.ok) {
    return cityResult.response
  }

  const stopIdResult = validateStopId(stopId)
  if (!stopIdResult.ok) {
    return stopIdResult.response
  }

  const stop = await getStopWithDetails(cityResult.data.id, stopIdResult.data)
  if (!stop) {
    return errorJson('Stop not found', 404)
  }

  const routeStops = stop.routeStops as (RouteStopRecord & { route?: RouteRecord })[]

  const departures = [] as {
    route: ReturnType<typeof serializeRouteWithStopMeta>
    directionName: string
    nextDepartures: ReturnType<typeof computeUpcomingDepartures>
  }[]

  for (const routeStop of routeStops) {
    if (!routeStop.route) continue
    const schedules = await getSchedulesForRouteDirection(
      cityResult.data.id,
      routeStop.route.code,
      routeStop.route.directionName
    )

    if (!schedules.length) continue

    const upcoming = computeUpcomingDepartures(schedules, routeStop.sequence, new Date(), 5)
    departures.push({
      route: serializeRouteWithStopMeta(routeStop as RouteStopRecord & { route: RouteRecord }),
      directionName: routeStop.route.directionName,
      nextDepartures: upcoming,
    })
  }

  return successJson({
    city: serializeCity(cityResult.data),
    stop: serializeStop(stop as StopRecord),
    departures,
  })
}
