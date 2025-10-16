import fsSync from 'fs'
import { promises as fs } from 'fs'
import path from 'path'
import { AVERAGE_MINUTES_PER_STOP } from '@/lib/schedules'
import { deriveNumericStopId } from '@/lib/utils/stop-id'

export type DatasetCity = { slug: string; name: string; id: number }

const DEFAULT_DATA_ROOTS = [
  path.resolve(process.cwd(), 'city_data(new)'),
  path.resolve(process.cwd(), 'city_data'),
]

function resolveConfiguredRoots() {
  const env = process.env.CITY_DATA_DIRS
  if (env && env.trim().length) {
    return env
      .split(path.delimiter)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0)
      .map((entry) => path.resolve(process.cwd(), entry))
  }
  return DEFAULT_DATA_ROOTS
}

// Known slugs mapped to friendly names (from README + newer datasets)
const CITY_NAME_BY_SLUG: Record<string, string> = {
  kotabharu: 'Kota Bharu',
  kualaterengganu: 'Kuala Terengganu',
  kotasetar: 'Kota Setar',
  kangar: 'Kangar',
  kuching: 'Kuching',
  johorbahru: 'Johor Bahru',
  ipoh: 'Ipoh',
  melaka: 'Melaka',
  seremban: 'Seremban',
}

const SLUG_ALIASES: Record<string, string> = {
  'kota-bharu': 'kotabharu',
  'kuala-terengganu': 'kualaterengganu',
  'alor-setar': 'kotasetar',
  'johor-bahru': 'johorbahru',
}

export function normalizeCitySlug(slug: string) {
  return SLUG_ALIASES[slug] ?? slug
}

async function fileExists(filePath: string) {
  try {
    await fs.access(filePath)
    return true
  } catch {
    return false
  }
}

function getDataDirs() {
  return resolveConfiguredRoots().filter((dir) => {
    try {
      return fsSync.statSync(dir).isDirectory()
    } catch {
      return false
    }
  })
}

async function resolveDataFile(slug: string, file: string) {
  for (const base of getDataDirs()) {
    const candidate = path.join(base, slug, file)
    if (await fileExists(candidate)) {
      return candidate
    }
  }
  return null
}

export async function listDatasetCities(): Promise<DatasetCity[]> {
  const seen = new Map<string, DatasetCity>()

  for (const base of getDataDirs()) {
    const entries = await fs.readdir(base, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (!entry.isDirectory()) continue

      const slug = entry.name
      if (seen.has(slug)) continue

      const hasStops = await fileExists(path.join(base, slug, 'stops.json'))
      const hasRoutes = await fileExists(path.join(base, slug, 'routes.json'))
      if (!hasStops || !hasRoutes) {
        // Some of the newer dumps only contain CSV scaffolding — skip until JSON is generated.
        continue
      }

      const name = CITY_NAME_BY_SLUG[slug] ?? slug
      seen.set(slug, { slug, name, id: seen.size + 1 })
    }
  }

  if (!seen.size) {
    Object.keys(CITY_NAME_BY_SLUG)
      .sort()
      .forEach((slug, index) => {
        seen.set(slug, { slug, name: CITY_NAME_BY_SLUG[slug], id: index + 1 })
      })
  }

  return Array.from(seen.values())
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((city, index) => ({ ...city, id: index + 1 }))
}

// dataset types
export type DatasetStop = {
  stop_id: string
  name: string
  latitude: number
  longitude: number
  routes?: string[]
}

export type DatasetRouteStop = {
  stop_id: string
  sequence: number
  direction: 'inbound' | 'outbound'
  stop_name: string
  latitude: number
  longitude: number
}

export type DatasetRoute = {
  route_id: string
  route_code: string
  name: string
  stops: DatasetRouteStop[]
}

export type StopSummary = { id: number; name: string; code?: string | null; latitude?: number | null; longitude?: number | null }
export type RouteSummary = { code: string; name: string; directionName?: string | null; color?: string | null }

export type DatasetScheduleColumn = {
  label: string
  direction?: string | null
  stop_id: string
  times: string[]
}

export type DatasetScheduleVariant = {
  variant_id: string
  service_id: string
  day_type?: string | null
  day_line?: string | null
  columns: DatasetScheduleColumn[]
}

export type DatasetSchedule = {
  route_code: string
  title?: string | null
  variants: DatasetScheduleVariant[]
}

export type StopDepartureEstimate = {
  routeCode: string
  routeName?: string | null
  direction?: string | null
  label?: string | null
  serviceId?: string | null
  dayLine?: string | null
  nextTimes: Array<{ time: string; minutesUntil: number; dayOffset: number }>
  allTimes: string[]
}

function toNumericId(stopId: string): number {
  return deriveNumericStopId(stopId)
}

export async function loadStops(slug: string): Promise<DatasetStop[]> {
  const file = await resolveDataFile(slug, 'stops.json')
  if (!file) {
    throw new Error(`Dataset stops.json not found for city "${slug}". Ensure city_data(new) is populated.`)
  }
  const raw = await fs.readFile(file, 'utf8')
  return JSON.parse(raw)
}

export async function loadRoutes(slug: string): Promise<DatasetRoute[]> {
  const file = await resolveDataFile(slug, 'routes.json')
  if (!file) {
    throw new Error(`Dataset routes.json not found for city "${slug}". Ensure city_data(new) is populated.`)
  }
  const raw = await fs.readFile(file, 'utf8')
  return JSON.parse(raw)
}

export async function loadSchedules(slug: string): Promise<DatasetSchedule[]> {
  const file = await resolveDataFile(slug, 'schedules.json')
  if (!file) return []
  const raw = await fs.readFile(file, 'utf8')
  try {
    const schedules = JSON.parse(raw)
    return Array.isArray(schedules) ? (schedules as DatasetSchedule[]) : []
  } catch (error) {
    console.warn(`[city-data] Failed to parse schedules for ${slug}`, error)
    return []
  }
}

export async function getStopIndex(slug: string): Promise<Map<number, DatasetStop>> {
  const stops = await loadStops(slug)
  const map = new Map<number, DatasetStop>()
  for (const s of stops) {
    map.set(toNumericId(s.stop_id), s)
  }
  return map
}

export type JourneySegment = {
  route: RouteSummary
  fromStop: StopSummary
  toStop: StopSummary
  stops: StopSummary[]
  minutes: number
}

export type DirectJourney = {
  route: RouteSummary
  originStop: StopSummary
  destinationStop: StopSummary
  stops: StopSummary[]
  minutes: number
}

export type TransferJourney = {
  transferStop: StopSummary
  totalMinutes: number
  segments: JourneySegment[]
}

export type JourneyPlanResult = { direct: DirectJourney[]; transfer: TransferJourney[] }

function summarizeStop(ds: DatasetStop): StopSummary {
  return { id: toNumericId(ds.stop_id), name: ds.name, code: null, latitude: ds.latitude, longitude: ds.longitude }
}

function summarizeRoute(dr: DatasetRoute, direction?: 'inbound' | 'outbound'): RouteSummary {
  return { code: dr.route_code, name: dr.name, directionName: direction ?? null, color: null }
}

function sequenceList(stops: DatasetRouteStop[], dir: 'inbound' | 'outbound') {
  return stops.filter((s) => s.direction === dir).sort((a, b) => a.sequence - b.sequence)
}

export async function planJourneyFromDataset(
  slug: string,
  originStopNumericId: number,
  destinationStopNumericId: number
): Promise<JourneyPlanResult> {
  const routes = await loadRoutes(slug)
  const stopIndex = await getStopIndex(slug)

  const direct: DirectJourney[] = []

  for (const route of routes) {
    for (const dir of ['inbound', 'outbound'] as const) {
      const seq = sequenceList(route.stops, dir)
      const idxByNumeric = new Map<number, number>()
      seq.forEach((rs, i) => idxByNumeric.set(toNumericId(rs.stop_id), i))

      const oIdx = idxByNumeric.get(originStopNumericId)
      const dIdx = idxByNumeric.get(destinationStopNumericId)
      if (oIdx !== undefined && dIdx !== undefined && oIdx < dIdx) {
        const oStop = stopIndex.get(originStopNumericId)!
        const dStop = stopIndex.get(destinationStopNumericId)!
        const minutes = Math.max(0, dIdx - oIdx) * AVERAGE_MINUTES_PER_STOP
        const between = seq.slice(oIdx, dIdx + 1)
        const betweenSummaries: StopSummary[] = between
          .map((b) => stopIndex.get(toNumericId(b.stop_id)))
          .filter(Boolean)
          .map((s) => summarizeStop(s as DatasetStop))

        direct.push({
          route: summarizeRoute(route, dir),
          originStop: summarizeStop(oStop),
          destinationStop: summarizeStop(dStop),
          stops: betweenSummaries,
          minutes,
        })
      }
    }
  }

  direct.sort((a, b) => a.minutes - b.minutes)
  const directLimited = direct.slice(0, 5)

  // Build indices for transfers
  type SeqInfo = { route: DatasetRoute; dir: 'inbound' | 'outbound'; seq: DatasetRouteStop[]; indexByNumeric: Map<number, number> }
  const sequences: SeqInfo[] = []
  for (const route of routes) {
    for (const dir of ['inbound', 'outbound'] as const) {
      const seq = sequenceList(route.stops, dir)
      if (!seq.length) continue
      const idx = new Map<number, number>()
      seq.forEach((rs, i) => idx.set(toNumericId(rs.stop_id), i))
      sequences.push({ route, dir, seq, indexByNumeric: idx })
    }
  }

  const transfers: TransferJourney[] = []
  const seen = new Set<string>()

  for (const a of sequences) {
    const oIdx = a.indexByNumeric.get(originStopNumericId)
    if (oIdx === undefined) continue

    for (const b of sequences) {
      const dIdx = b.indexByNumeric.get(destinationStopNumericId)
      if (dIdx === undefined) continue
      // If same route, prefer direct already handled — skip transfers that stay on the same route
      if (
        a.route.route_id === b.route.route_id ||
        (a.route.route_code &&
          b.route.route_code &&
          a.route.route_code.trim().toUpperCase() === b.route.route_code.trim().toUpperCase())
      ) continue

      // Find shared stop that is after origin in A and before destination in B
      for (const [stopNum, aPos] of a.indexByNumeric) {
        if (aPos <= oIdx) continue
        const bPos = b.indexByNumeric.get(stopNum)
        if (bPos === undefined) continue
        if (bPos >= dIdx) continue

        const key = `${a.route.route_id}:${a.dir}|${b.route.route_id}:${b.dir}|${stopNum}`
        if (seen.has(key)) continue
        seen.add(key)

        const transferDs = stopIndex.get(stopNum)!
        const firstMinutes = Math.max(0, aPos - oIdx) * AVERAGE_MINUTES_PER_STOP
        const secondMinutes = Math.max(0, dIdx - bPos) * AVERAGE_MINUTES_PER_STOP

        const firstBetween = a.seq.slice(oIdx, aPos + 1)
        const secondBetween = b.seq.slice(bPos, dIdx + 1)

        const firstStops: StopSummary[] = firstBetween
          .map((b) => stopIndex.get(toNumericId(b.stop_id)))
          .filter(Boolean)
          .map((s) => summarizeStop(s as DatasetStop))

        const secondStops: StopSummary[] = secondBetween
          .map((b) => stopIndex.get(toNumericId(b.stop_id)))
          .filter(Boolean)
          .map((s) => summarizeStop(s as DatasetStop))

        transfers.push({
          transferStop: summarizeStop(transferDs),
          totalMinutes: firstMinutes + secondMinutes,
          segments: [
            {
              route: summarizeRoute(a.route, a.dir),
              fromStop: summarizeStop(stopIndex.get(originStopNumericId)!),
              toStop: summarizeStop(transferDs),
              stops: firstStops,
              minutes: firstMinutes,
            },
            {
              route: summarizeRoute(b.route, b.dir),
              fromStop: summarizeStop(transferDs),
              toStop: summarizeStop(stopIndex.get(destinationStopNumericId)!),
              stops: secondStops,
              minutes: secondMinutes,
            },
          ],
        })
      }
    }
  }

  transfers.sort((a, b) => a.totalMinutes - b.totalMinutes)
  const transferLimited = transfers.slice(0, 5)

  return { direct: directLimited, transfer: transferLimited }
}

// --------- Enhancements: Routes summaries, route detail, stop detail, nearby ---------

export type RouteSummaryItem = {
  route_id: string
  route_code: string
  name: string
  directions: ("inbound" | "outbound")[]
  stopCountInbound: number
  stopCountOutbound: number
}

export async function listRouteSummaries(slug: string): Promise<RouteSummaryItem[]> {
  const routes = await loadRoutes(slug)
  return routes.map((r) => {
    const inbound = r.stops.filter((s) => s.direction === 'inbound')
    const outbound = r.stops.filter((s) => s.direction === 'outbound')
    const directions: ("inbound" | "outbound")[] = []
    if (inbound.length) directions.push('inbound')
    if (outbound.length) directions.push('outbound')
    return {
      route_id: r.route_id,
      route_code: r.route_code,
      name: r.name,
      directions,
      stopCountInbound: inbound.length,
      stopCountOutbound: outbound.length,
    }
  })
}

export type RouteDetail = {
  route_id: string
  route_code: string
  name: string
  inbound: Array<{ stopId: number; name: string; sequence: number; latitude: number; longitude: number }>
  outbound: Array<{ stopId: number; name: string; sequence: number; latitude: number; longitude: number }>
}

export async function getRouteDetail(slug: string, routeCode: string): Promise<RouteDetail | null> {
  const routes = await loadRoutes(slug)
  const match = routes.find((r) => r.route_code.toLowerCase() === routeCode.toLowerCase())
  if (!match) return null
  const inbound = sequenceList(match.stops, 'inbound').map((s) => ({
    stopId: toNumericId(s.stop_id),
    name: s.stop_name,
    sequence: s.sequence,
    latitude: s.latitude,
    longitude: s.longitude,
  }))
  const outbound = sequenceList(match.stops, 'outbound').map((s) => ({
    stopId: toNumericId(s.stop_id),
    name: s.stop_name,
    sequence: s.sequence,
    latitude: s.latitude,
    longitude: s.longitude,
  }))
  return {
    route_id: match.route_id,
    route_code: match.route_code,
    name: match.name,
    inbound,
    outbound,
  }
}

export async function getStopByNumericId(slug: string, stopNumericId: number): Promise<DatasetStop | undefined> {
  const idx = await getStopIndex(slug)
  return idx.get(stopNumericId)
}

export type ServingRouteMeta = {
  route_id: string
  route_code: string
  name: string
  directions: ("inbound" | "outbound")[]
  sequences: { direction: "inbound" | "outbound"; sequence: number }[]
}

export async function getRoutesServingStop(slug: string, stopNumericId: number): Promise<ServingRouteMeta[]> {
  const routes = await loadRoutes(slug)
  const metas: ServingRouteMeta[] = []
  for (const r of routes) {
    const sequences: { direction: 'inbound' | 'outbound'; sequence: number }[] = []
    let hasInbound = false
    let hasOutbound = false
    for (const d of ['inbound', 'outbound'] as const) {
      const seq = sequenceList(r.stops, d)
      const pos = seq.find((s) => toNumericId(s.stop_id) === stopNumericId)
      if (pos) {
        sequences.push({ direction: d, sequence: pos.sequence })
        if (d === 'inbound') hasInbound = true
        else hasOutbound = true
      }
    }
    if (sequences.length) {
      metas.push({
        route_id: r.route_id,
        route_code: r.route_code,
        name: r.name,
        directions: [hasInbound ? 'inbound' : undefined, hasOutbound ? 'outbound' : undefined].filter(Boolean) as (
          | 'inbound'
          | 'outbound'
        )[],
        sequences,
      })
    }
  }
  return metas
}

function parseTimeToMinutes(value: string): number | null {
  const trimmed = value.trim()
  const match = /^([0-9]{1,2}):([0-9]{2})$/.exec(trimmed)
  if (!match) return null
  const hours = Number.parseInt(match[1], 10)
  const minutes = Number.parseInt(match[2], 10)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null
  return hours * 60 + minutes
}

function minutesToClock(minutes: number) {
  const normalized = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(normalized / 60)
  const m = normalized % 60
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`
}

export async function getStopDepartures(slug: string, stopId: number, limit = 3): Promise<StopDepartureEstimate[]> {
  const schedules = await loadSchedules(slug)
  if (!schedules.length) return []

  const targetNumeric = toNumericId(String(stopId))
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  type Accumulator = {
    routeCode: string
    routeName?: string | null
    direction?: string | null
    label?: string | null
    serviceId?: string | null
    dayLine?: string | null
    times: Array<{ absoluteMinutes: number; display: string }>
  }

  const grouped = new Map<string, Accumulator>()

  for (const schedule of schedules) {
    const routeCode = schedule.route_code
    const routeName = schedule.title ?? schedule.route_code
    const variants = Array.isArray(schedule.variants) ? schedule.variants : []
    for (const variant of variants) {
      const columns = Array.isArray(variant.columns) ? variant.columns : []
      for (const column of columns) {
        const numeric = toNumericId(column.stop_id)
        if (numeric !== targetNumeric) continue
        const key = `${routeCode}:${column.direction ?? variant.variant_id ?? column.label ?? 'default'}`
        const entry = grouped.get(key) ?? {
          routeCode,
          routeName,
          direction: column.direction ?? undefined,
          label: column.label ?? undefined,
          serviceId: variant.service_id ?? undefined,
          dayLine: variant.day_line ?? variant.day_type ?? undefined,
          times: [],
        }
        const times = Array.isArray(column.times) ? column.times : []
        for (const rawTime of times) {
          const baseMinutes = parseTimeToMinutes(rawTime)
          if (baseMinutes == null) continue
          entry.times.push({ absoluteMinutes: baseMinutes, display: minutesToClock(baseMinutes) })
        }
        grouped.set(key, entry)
      }
    }
  }

  const results: StopDepartureEstimate[] = []

  grouped.forEach((entry) => {
    if (!entry.times.length) return
    const enriched = entry.times.map(({ absoluteMinutes, display }) => {
      const totalMinutes = absoluteMinutes
      const baseMinutes = ((totalMinutes % 1440) + 1440) % 1440
      const dayCycles = Math.floor(totalMinutes / 1440)
      let minutesUntil = baseMinutes - nowMinutes + dayCycles * 1440
      let dayOffset = dayCycles
      if (minutesUntil < 0) {
        minutesUntil += 1440
        dayOffset += 1
      }
      return { display, minutesUntil, dayOffset }
    })

    enriched.sort((a, b) => a.minutesUntil - b.minutesUntil)

    const nextTimes = enriched.slice(0, Math.max(1, limit)).map((item) => ({
      time: item.display,
      minutesUntil: item.minutesUntil,
      dayOffset: item.dayOffset,
    }))

    if (!nextTimes.length) return

    results.push({
      routeCode: entry.routeCode,
      routeName: entry.routeName,
      direction: entry.direction,
      label: entry.label,
      serviceId: entry.serviceId,
      dayLine: entry.dayLine,
      nextTimes,
      allTimes: entry.times.map((time) => time.display),
    })
  })

  results.sort((a, b) => {
    const aMinutes = a.nextTimes[0]?.minutesUntil ?? Number.POSITIVE_INFINITY
    const bMinutes = b.nextTimes[0]?.minutesUntil ?? Number.POSITIVE_INFINITY
    return aMinutes - bMinutes
  })

  return results
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export async function findNearbyStops(slug: string, centerId: number, limit = 8) {
  const stops = await loadStops(slug)
  const center = stops.find((s) => toNumericId(s.stop_id) === centerId)
  if (!center) return []
  const { latitude: lat1, longitude: lon1 } = center
  return stops
    .filter((s) => toNumericId(s.stop_id) !== centerId)
    .map((s) => ({
      stop: s,
      distance: haversineMeters(lat1, lon1, s.latitude, s.longitude),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
}
