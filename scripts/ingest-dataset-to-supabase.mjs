#!/usr/bin/env node
/**
 * Imports the JSON datasets under city_data(new) into Supabase.
 * Works as a standalone Node script so it can run without TypeScript tooling.
 */
import fs from 'node:fs'
import { promises as fsp } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(__dirname, '..')

const CITY_NAME_BY_SLUG = {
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

const DEFAULT_ROOTS = [path.join(projectRoot, 'city_data(new)'), path.join(projectRoot, 'city_data')]

function applyEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return
  const content = fs.readFileSync(filePath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const match = line.match(/^([\w.-]+)\s*=\s*(.*)$/)
    if (!match) continue
    const [, key, rest] = match
    if (process.env[key] !== undefined) continue
    let value = rest.trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    value = value.replace(/\\n/g, '\n')
    process.env[key] = value
  }
}

function resolveDataRoots() {
  const custom = process.env.CITY_DATA_DIRS
  if (custom && custom.trim().length) {
    return custom
      .split(path.delimiter)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .map((entry) => path.resolve(projectRoot, entry))
  }
  return DEFAULT_ROOTS
}

async function fileExists(filePath) {
  try {
    await fsp.access(filePath)
    return true
  } catch {
    return false
  }
}

const HASH_OFFSET = 900_000_000
const HASH_MOD = 100_000_000

function fallbackHash(value) {
  let hash = 0
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function toNumericId(stopId) {
  if (typeof stopId === 'number' && Number.isFinite(stopId)) return stopId
  const stringValue = String(stopId ?? '').trim()
  if (!stringValue) return HASH_OFFSET + 1
  const digits = stringValue.replace(/\D+/g, '')
  if (digits.length) {
    const parsed = Number.parseInt(digits, 10)
    if (Number.isFinite(parsed)) return parsed
  }
  return HASH_OFFSET + (fallbackHash(stringValue) % HASH_MOD)
}

async function readJson(filePath) {
  const raw = await fsp.readFile(filePath, 'utf8')
  return JSON.parse(raw)
}

async function collectDataFiles(slug, file) {
  const files = []
  for (const base of resolveDataRoots()) {
    const candidate = path.join(base, slug, file)
    if (await fileExists(candidate)) {
      files.push(candidate)
    }
  }
  return files
}

async function loadMergedStops(slug) {
  const files = await collectDataFiles(slug, 'stops.json')
  if (!files.length) {
    throw new Error(`Dataset stops.json not found for city "${slug}"`)
  }

  const seen = new Set()
  const merged = []

  for (const file of files) {
    const stops = await readJson(file)
    for (const stop of stops) {
      const identifier = stop.stop_id ?? stop.id ?? stop.name ?? ''
      const numericKey = toNumericId(identifier)
      const key = `id:${numericKey}`
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(stop)
    }
  }

  return merged
}

async function loadMergedRoutes(slug) {
  const files = await collectDataFiles(slug, 'routes.json')
  if (!files.length) {
    throw new Error(`Dataset routes.json not found for city "${slug}"`)
  }

  const byKey = new Map()
  const order = []

  for (const file of files) {
    const routes = await readJson(file)
    for (const route of routes) {
      if (!route) continue
      const keySource = route.route_code ?? route.route_id ?? route.name
      if (!keySource) continue
      const key = String(keySource).trim().toLowerCase()
      if (!key.length) continue

      const incomingStops = Array.isArray(route.stops) ? route.stops.length : 0
      if (!byKey.has(key)) {
        byKey.set(key, route)
        order.push(key)
        continue
      }

      const existing = byKey.get(key)
      const existingStops = Array.isArray(existing?.stops) ? existing.stops.length : 0
      if (incomingStops > existingStops) {
        byKey.set(key, route)
      }
    }
  }

  return order.map((key) => byKey.get(key)).filter(Boolean)
}

async function loadMergedSchedules(slug) {
  const files = await collectDataFiles(slug, 'schedules.json')
  if (!files.length) return []
  const merged = new Map()

  for (const file of files) {
    try {
      const schedules = await readJson(file)
      if (!Array.isArray(schedules)) continue
      for (const schedule of schedules) {
        if (!schedule || !schedule.route_code) continue
        const key = String(schedule.route_code).trim().toLowerCase()
        if (!key.length) continue
        if (!merged.has(key)) {
          merged.set(key, schedule)
          continue
        }
        // Merge simple arrays by preferring incoming variants that are not already present
        const existing = merged.get(key)
        if (!Array.isArray(existing?.variants) || !Array.isArray(schedule.variants)) continue
        const seen = new Set((existing.variants ?? []).map((variant) => variant?.variant_id ?? variant?.day_line ?? ''))
        const nextVariants = [...existing.variants]
        for (const variant of schedule.variants) {
          const signature = variant?.variant_id ?? variant?.day_line ?? ''
          if (!seen.has(signature)) {
            nextVariants.push(variant)
            seen.add(signature)
          }
        }
        existing.variants = nextVariants
        merged.set(key, existing)
      }
    } catch (error) {
      console.warn(`⚠️  Failed to parse schedules for ${slug} from ${file}`, error)
    }
  }

  return Array.from(merged.values())
}

async function gatherDatasetCities() {
  const roots = resolveDataRoots().filter((dir) => {
    try {
      return fs.statSync(dir).isDirectory()
    } catch {
      return false
    }
  })

  const seen = new Map()
  for (const root of roots) {
    const entries = await fsp.readdir(root, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const slug = entry.name
      if (seen.has(slug)) continue
      const stopsPath = path.join(root, slug, 'stops.json')
      const routesPath = path.join(root, slug, 'routes.json')
      const hasStops = await fileExists(stopsPath)
      const hasRoutes = await fileExists(routesPath)
      if (!hasStops || !hasRoutes) continue
      seen.set(slug, {
        slug,
        name: CITY_NAME_BY_SLUG[slug] ?? slug,
      })
    }
  }
  return Array.from(seen.values()).sort((a, b) => a.slug.localeCompare(b.slug))
}

async function insertInBatches(supabase, table, rows, batchSize = 1000) {
  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize)
    if (!chunk.length) continue
    const { error } = await supabase.from(table).insert(chunk)
    if (error) throw error
  }
}

async function upsertCity(supabase, slug, name) {
  const { data, error } = await supabase
    .from('cities')
    .upsert({ slug, name }, { onConflict: 'slug' })
    .select('id')

  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  if (row?.id) return row.id

  const { data: fetched, error: fetchErr } = await supabase
    .from('cities')
    .select('id')
    .eq('slug', slug)
    .single()

  if (fetchErr) throw fetchErr
  return fetched.id
}

async function purgeExistingCityData(supabase, slug, routeIds) {
  if (routeIds.length) {
    const { error: routeStopsErr } = await supabase.from('route_stops').delete().in('route_id', routeIds)
    if (routeStopsErr && routeStopsErr.code !== 'PGRST116') throw routeStopsErr
  }

  const { error: routesErr } = await supabase.from('routes').delete().eq('city_slug', slug)
  if (routesErr) throw routesErr

  const { error: stopsErr } = await supabase.from('stops').delete().eq('city_slug', slug)
  if (stopsErr) throw stopsErr
}

async function purgeSchedulesForCity(supabase, cityId) {
  const { error } = await supabase.from('schedules').delete().eq('city_id', cityId)
  if (error && error.code !== 'PGRST116') throw error
}

async function fetchExistingRouteIds(supabase, slug) {
  const { data, error } = await supabase.from('routes').select('route_id').eq('city_slug', slug)
  if (error) throw error
  return (data ?? []).map((row) => row.route_id)
}

function summarize(citySlug, stops, routes, insertedStops, insertedRoutes, insertedRouteStops) {
  return {
    slug: citySlug,
    stops: stops.length,
    routes: routes.length,
    routeStops: routes.reduce((acc, route) => acc + (route.stops?.length ?? 0), 0),
    ingestedStops: insertedStops.length,
    ingestedRoutes: insertedRoutes.length,
    ingestedRouteStops: insertedRouteStops.length,
  }
}

async function ingestCity(supabase, city) {
  const stops = await loadMergedStops(city.slug)
  const routes = await loadMergedRoutes(city.slug)
  const schedules = await loadMergedSchedules(city.slug)

  const stopRows = []
  const skippedStops = []
  const missingStopCoords = []

  for (const stop of stops) {
    const numericId = toNumericId(stop.stop_id)
    if (!numericId) {
      skippedStops.push(stop.stop_id)
      continue
    }
    if (stop.latitude == null || stop.longitude == null) {
      missingStopCoords.push(stop.stop_id)
      continue
    }
    stopRows.push({
      id: numericId,
      stop_code: stop.stop_id,
      name: stop.name ?? stop.stop_id,
      latitude: Number(stop.latitude),
      longitude: Number(stop.longitude),
      city_slug: city.slug,
      routes: Array.isArray(stop.routes) ? stop.routes : [],
    })
  }

  const routeRows = []
  const routeStopRows = []
  const missingRouteStopCoords = []

  for (const route of routes) {
    if (!route || !route.route_id) continue
    routeRows.push({
      route_id: route.route_id,
      route_code: route.route_code ?? route.route_id,
      name: route.name ?? route.route_code ?? route.route_id,
      city_slug: city.slug,
    })
    for (const stop of route.stops ?? []) {
      const numericId = toNumericId(stop.stop_id)
      if (!numericId) continue
      if (stop.latitude == null || stop.longitude == null) {
        missingRouteStopCoords.push(`${route.route_id}:${stop.stop_id}`)
        continue
      }
      const direction = stop.direction === 'inbound' ? 'inbound' : 'outbound'
      routeStopRows.push({
        route_id: route.route_id,
        direction,
        sequence: Number(stop.sequence ?? 0),
        stop_id: numericId,
        stop_code: stop.stop_id,
        stop_name: stop.stop_name ?? stop.stop_id,
        latitude: Number(stop.latitude),
        longitude: Number(stop.longitude),
      })
    }
  }

  routeStopRows.sort((a, b) => {
    if (a.route_id === b.route_id) {
      if (a.direction === b.direction) return a.sequence - b.sequence
      return a.direction.localeCompare(b.direction)
    }
    return a.route_id.localeCompare(b.route_id)
  })

  const cityId = await upsertCity(supabase, city.slug, city.name)
  const existingRouteIds = await fetchExistingRouteIds(supabase, city.slug)

  await purgeExistingCityData(supabase, city.slug, existingRouteIds)
  await purgeSchedulesForCity(supabase, cityId)

  await insertInBatches(supabase, 'stops', stopRows)
  await insertInBatches(supabase, 'routes', routeRows)
  await insertInBatches(supabase, 'route_stops', routeStopRows)

  const warnings = []
  if (skippedStops.length) {
    warnings.push(`skipped ${skippedStops.length} stops without numeric IDs (${skippedStops.slice(0, 5).join(', ')}${skippedStops.length > 5 ? ', ...' : ''})`)
  }
  if (missingStopCoords.length) {
    warnings.push(`ignored ${missingStopCoords.length} stops missing coordinates (${missingStopCoords.slice(0, 5).join(', ')}${missingStopCoords.length > 5 ? ', ...' : ''})`)
  }
  if (missingRouteStopCoords.length) {
    warnings.push(
      `ignored ${missingRouteStopCoords.length} route_stops missing coordinates (${missingRouteStopCoords.slice(0, 5).join(', ')}${missingRouteStopCoords.length > 5 ? ', ...' : ''})`
    )
  }
  if (!schedules.length) {
    warnings.push('no schedules.json data detected')
  }
  if (warnings.length) {
    console.warn(`⚠️  ${city.slug}: ${warnings.join('; ')}`)
  }

  return summarize(city.slug, stops, routes, stopRows, routeRows, routeStopRows)
}

async function main() {
  applyEnvFile(path.join(projectRoot, '.env'))
  applyEnvFile(path.join(projectRoot, '.env.local'))

  const url = process.env.SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY

  if (!url || !serviceKey) {
    console.error('❌ Missing Supabase credentials. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment or .env/.env.local files.')
    process.exit(1)
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false },
    global: { fetch: (...args) => fetch(...args) },
  })

  const cities = await gatherDatasetCities()
  if (!cities.length) {
    console.error('❌ No dataset cities found. Populate city_data(new) or set CITY_DATA_DIRS.')
    process.exit(1)
  }

  console.log(`🚚 Ingesting ${cities.length} cities into Supabase...\n`)
  const summaries = []

  for (const city of cities) {
    const start = Date.now()
    process.stdout.write(`• ${city.name} (${city.slug})... `)
    try {
      const summary = await ingestCity(supabase, city)
      const ms = Date.now() - start
      console.log(`done in ${ms}ms (stops ${summary.ingestedStops}, routes ${summary.ingestedRoutes}, route_stops ${summary.ingestedRouteStops})`)
      summaries.push(summary)
    } catch (error) {
      console.log('failed')
      console.error(error)
    }
  }

  const totalStops = summaries.reduce((acc, item) => acc + item.ingestedStops, 0)
  const totalRoutes = summaries.reduce((acc, item) => acc + item.ingestedRoutes, 0)
  const totalRouteStops = summaries.reduce((acc, item) => acc + item.ingestedRouteStops, 0)

  console.log('\n✅ Ingestion complete.')
  console.log(`   Cities: ${summaries.length}`)
  console.log(`   Stops: ${totalStops}`)
  console.log(`   Routes: ${totalRoutes}`)
  console.log(`   Route stops: ${totalRouteStops}`)
}

main().catch((error) => {
  console.error('Unexpected failure during ingestion.')
  console.error(error)
  process.exit(1)
})
