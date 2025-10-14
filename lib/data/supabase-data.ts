import { getSupabase } from '@/lib/supabase/client'
import type {
  DatasetCity,
  DatasetStop,
  JourneyPlanResult,
  StopSummary,
  RouteSummary,
} from '@/lib/data/city-data'
import { AVERAGE_MINUTES_PER_STOP } from '@/lib/schedules'

function toNumericId(stopId: string) {
  const digits = stopId.replace(/\D+/g, '')
  return Number(digits)
}

const debugLog = (...args: any[]) => {
  if (process.env.DEBUG_JOURNEY === '1') {
    console.log(...args)
  }
}

export async function supaListCities(): Promise<DatasetCity[]> {
  const supa = getSupabase()
  if (!supa) return []
  const { data, error } = await supa.from('cities').select('slug,name,id').order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as DatasetCity[]
}

export async function supaLoadStops(slug: string): Promise<DatasetStop[]> {
  const supa = getSupabase()
  if (!supa) return []
  const { data, error } = await supa
    .from('stops')
    .select('stop_id:stop_code,name,latitude,longitude,routes')
    .eq('city_slug', slug)
    .order('name', { ascending: true })
  if (error) throw error
  return (data ?? []) as unknown as DatasetStop[]
}

export async function supaListRouteSummaries(slug: string) {
  const supa = getSupabase()
  if (!supa) return []
  // Expect a materialized summary or compute on the fly
  const { data, error } = await supa.rpc('route_summaries_by_city', { p_city_slug: slug })
  if (error) throw error
  return data as Array<{
    route_id: string
    route_code: string
    name: string
    directions: ('inbound' | 'outbound')[]
    stopCountInbound: number
    stopCountOutbound: number
  }>
}

export async function supaGetRouteDetail(slug: string, routeCode: string) {
  const supa = getSupabase()
  if (!supa) return null
  const { data: routeRows, error } = await supa
    .from('routes')
    .select('route_id,route_code,name')
    .eq('city_slug', slug)
    .eq('route_code', routeCode)
    .limit(1)
  if (error) throw error
  const route = routeRows?.[0]
  if (!route) return null

  const { data: stops, error: errStops } = await supa
    .from('route_stops')
    .select('stop_id,sequence,direction,stop_name,latitude,longitude')
    .eq('route_id', route.route_id)
    .order('direction', { ascending: true })
    .order('sequence', { ascending: true })
  if (errStops) throw errStops

  const inbound = (stops ?? []).filter((s: any) => s.direction === 'inbound').map((s: any) => ({
    stopId: s.stop_id as number,
    name: s.stop_name as string,
    sequence: s.sequence as number,
    latitude: s.latitude as number,
    longitude: s.longitude as number,
  }))
  const outbound = (stops ?? []).filter((s: any) => s.direction === 'outbound').map((s: any) => ({
    stopId: s.stop_id as number,
    name: s.stop_name as string,
    sequence: s.sequence as number,
    latitude: s.latitude as number,
    longitude: s.longitude as number,
  }))

  return { route_id: route.route_id, route_code: route.route_code, name: route.name, inbound, outbound }
}

export async function supaGetStopByNumericId(slug: string, stopNumericId: number) {
  const supa = getSupabase()
  if (!supa) return undefined
  const { data, error } = await supa
    .from('stops')
    .select('stop_id:stop_code,name,latitude,longitude')
    .eq('city_slug', slug)
    .eq('id', stopNumericId)
    .limit(1)
  if (error) throw error
  return data?.[0]
}

export async function supaGetRoutesServingStop(slug: string, stopNumericId: number) {
  const supa = getSupabase()
  if (!supa) return []
  const { data, error } = await supa
    .from('route_stops')
    .select('route_id,sequence,direction,routes!inner(route_id,route_code,name,city_slug)')
    .eq('stop_id', stopNumericId)
  if (error) throw error

  const grouped = new Map<string, { route_id: string; route_code: string; name: string; sequences: { direction: 'inbound'|'outbound'; sequence: number }[]; directions: ('inbound'|'outbound')[] }>()
  for (const row of data ?? []) {
    const r = (row as any).routes
    if (!r || r.city_slug !== slug) continue
    const key = r.route_id
    if (!grouped.has(key)) grouped.set(key, { route_id: r.route_id, route_code: r.route_code, name: r.name, sequences: [], directions: [] })
    const entry = grouped.get(key)!
    entry.sequences.push({ direction: row.direction as any, sequence: row.sequence as number })
    if (!entry.directions.includes(row.direction as any)) entry.directions.push(row.direction as any)
  }
  return Array.from(grouped.values())
}

export async function supaFindNearbyStops(slug: string, centerId: number, limit = 8) {
  const supa = getSupabase()
  if (!supa) return []
  const { data: centerRows, error: cErr } = await supa
    .from('stops')
    .select('latitude,longitude')
    .eq('city_slug', slug)
    .eq('id', centerId)
    .limit(1)
  if (cErr) throw cErr
  const center = centerRows?.[0]
  if (!center) return []
  const { data, error } = await supa
    .rpc('nearby_stops', { p_city_slug: slug, p_lat: center.latitude, p_lon: center.longitude, p_limit: limit })
  if (error) throw error
  return data as Array<{ stop: any; distance: number }>
}

export async function supaPlanJourney(slug: string, originStopId: number, destinationStopId: number): Promise<JourneyPlanResult> {
  const supa = getSupabase()
  if (!supa) return { direct: [], transfer: [] }
  const { data: rows, error } = await supa
    .from('route_stops')
    .select('route_id,sequence,direction,stop_id:stop_code,stop_name,latitude,longitude,routes!inner(route_id,route_code,name,city_slug)')
    .eq('routes.city_slug', slug)
    .order('direction', { ascending: true })
    .order('sequence', { ascending: true })
  if (error) throw error

  debugLog(`[supaPlanJourney] rows fetched: ${rows ? rows.length : 0}`)

  type SeqEntry = { route_id: string; route_code: string; name: string; dir: 'inbound'|'outbound'; seq: number; stop_id: number; stop_name: string }
  const seqs: SeqEntry[] = (rows ?? []).map((row: any) => ({
    route_id: row.route_id,
    route_code: row.routes.route_code,
    name: row.routes.name,
    dir: row.direction,
    seq: row.sequence,
    stop_id: typeof row.stop_id === 'number' ? row.stop_id : toNumericId(String(row.stop_id)),
    stop_name: row.stop_name,
  }))

  const grouped = new Map<string, SeqEntry[]>()
  for (const e of seqs) {
    const key = `${e.route_id}:${e.dir}`
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key)!.push(e)
  }

  const sequences = Array.from(grouped.values()).map((entries) => entries.sort((a, b) => a.seq - b.seq))

  // Debug: log sequences summary
  debugLog(
    '[supaPlanJourney] sequences:',
    sequences.map((s) => ({ route_id: s[0].route_id, route_code: s[0].route_code, dir: s[0].dir, length: s.length }))
  )

  const toStopSummary = (stopId: number, name: string): StopSummary => ({ id: stopId, name })
  const toRouteSummary = (code: string, name: string, dir: 'inbound'|'outbound'): RouteSummary => ({ code, name, directionName: dir })

  const direct: JourneyPlanResult['direct'] = []

  for (const seq of sequences) {
    const code = seq[0].route_code
    const name = seq[0].name
    const idxByStop = new Map<number, number>()
    seq.forEach((s, i) => idxByStop.set(s.stop_id, i))
    const o = idxByStop.get(originStopId)
    const d = idxByStop.get(destinationStopId)
    if (o !== undefined && d !== undefined && o < d) {
      direct.push({
        route: toRouteSummary(code, name, seq[0].dir),
        originStop: toStopSummary(seq[o].stop_id, seq[o].stop_name),
        destinationStop: toStopSummary(seq[d].stop_id, seq[d].stop_name),
        stops: seq.slice(o, d + 1).map((s) => toStopSummary(s.stop_id, s.stop_name)),
        minutes: Math.max(0, d - o) * AVERAGE_MINUTES_PER_STOP,
      })
    }
  }
  direct.sort((a, b) => a.minutes - b.minutes)
  const directLimited = direct.slice(0, 5)

  const transfer: JourneyPlanResult['transfer'] = []
  const seen = new Set<string>()

  for (const a of sequences) {
    const idxA = new Map<number, number>()
    a.forEach((s, i) => idxA.set(s.stop_id, i))
    const o = idxA.get(originStopId)
    if (o === undefined) continue

    for (const b of sequences) {
      const idxB = new Map<number, number>()
      b.forEach((s, i) => idxB.set(s.stop_id, i))
      const d = idxB.get(destinationStopId)
      if (d === undefined) continue
      if (
        a[0].route_id === b[0].route_id ||
        (a[0].route_code &&
          b[0].route_code &&
          a[0].route_code.trim().toUpperCase() === b[0].route_code.trim().toUpperCase())
      ) continue

      for (const [stop, posA] of idxA) {
        if (posA <= o) continue
        const posB = idxB.get(stop)
        if (posB === undefined) continue
        if (posB >= d) continue
        const key = `${a[0].route_id}:${a[0].dir}|${b[0].route_id}:${b[0].dir}|${stop}`
        if (seen.has(key)) continue
        seen.add(key)

        // Debug: log candidate transfer
        debugLog('[supaPlanJourney] candidate transfer', {
          a: { route_id: a[0].route_id, route_code: a[0].route_code, dir: a[0].dir },
          b: { route_id: b[0].route_id, route_code: b[0].route_code, dir: b[0].dir },
          stop,
          posA,
          posB,
          key,
        })

        const firstMinutes = Math.max(0, posA - o) * AVERAGE_MINUTES_PER_STOP
        const secondMinutes = Math.max(0, d - posB) * AVERAGE_MINUTES_PER_STOP

        transfer.push({
          transferStop: toStopSummary(stop, a[posA].stop_name),
          totalMinutes: firstMinutes + secondMinutes,
          segments: [
            {
              route: toRouteSummary(a[0].route_code, a[0].name, a[0].dir),
              fromStop: toStopSummary(a[o].stop_id, a[o].stop_name),
              toStop: toStopSummary(a[posA].stop_id, a[posA].stop_name),
              stops: a.slice(o, posA + 1).map((s) => toStopSummary(s.stop_id, s.stop_name)),
              minutes: firstMinutes,
            },
            {
              route: toRouteSummary(b[0].route_code, b[0].name, b[0].dir),
              fromStop: toStopSummary(b[posB].stop_id, b[posB].stop_name),
              toStop: toStopSummary(b[d].stop_id, b[d].stop_name),
              stops: b.slice(posB, d + 1).map((s) => toStopSummary(s.stop_id, s.stop_name)),
              minutes: secondMinutes,
            },
          ],
        })
      }
    }
  }
  transfer.sort((a, b) => a.totalMinutes - b.totalMinutes)
  const transferLimited = transfer.slice(0, 5)

  // Debug summary
  debugLog(`[supaPlanJourney] results direct=${directLimited.length} transfer=${transferLimited.length}`)

  return { direct: directLimited, transfer: transferLimited }
}
