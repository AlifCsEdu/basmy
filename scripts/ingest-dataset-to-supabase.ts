import { listDatasetCities, loadStops, loadRoutes } from '../lib/data/city-data'

const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in env. Aborting.')
  process.exit(1)
}

const REST = `${SUPABASE_URL}/rest/v1`
const headers = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates',
} as const

async function upsert(table: string, rows: any[], onConflict?: string | string[]) {
  if (!rows.length) return
  const qp = onConflict ? `?on_conflict=${Array.isArray(onConflict) ? onConflict.join(',') : onConflict}` : ''
  const res = await fetch(`${REST}/${table}${qp}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(rows),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Upsert failed for ${table}: ${res.status} ${text}`)
  }
}

function toNumericId(stopId: string) {
  return Number(String(stopId).replace(/\D+/g, ''))
}

async function main() {
  console.log('Loading dataset…')
  const cities = await listDatasetCities()

  console.log(`Upserting ${cities.length} cities…`)
  await upsert('cities', cities.map((c) => ({ id: c.id, slug: c.slug, name: c.name })), 'slug')

  for (const city of cities) {
    console.log(`\nCity: ${city.slug} — ${city.name}`)

    const [stops, routes] = await Promise.all([loadStops(city.slug), loadRoutes(city.slug)])

    const stopsRows = stops
      .map((s) => {
        const numericId = toNumericId(s.stop_id)
        if (!Number.isFinite(numericId) || numericId <= 0) return null
        const routeCodes = Array.isArray(s.routes) ? Array.from(new Set(s.routes.filter(Boolean))) : []
        return {
          id: numericId,
          stop_code: s.stop_id,
          name: s.name,
          latitude: s.latitude,
          longitude: s.longitude,
          city_slug: city.slug,
          routes: routeCodes,
        }
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)

    if (stopsRows.length) {
      console.log(`Upserting ${stopsRows.length} stops…`)
      await upsert('stops', stopsRows, 'stop_code')
    } else {
      console.warn(`No valid stops for ${city.slug}, skipping stop import.`)
    }

    const routesRows = routes.map((r) => ({
      route_id: r.route_id,
      route_code: r.route_code,
      name: r.name,
      city_slug: city.slug,
    }))

    console.log(`Upserting ${routesRows.length} routes…`)
    await upsert('routes', routesRows, 'route_id')

    // route_stops — chunk by 800 to avoid payloads too big
    const routeStopsRows = []
    for (const r of routes) {
      for (const s of r.stops) {
        const numericId = toNumericId(s.stop_id)
        if (!Number.isFinite(numericId) || numericId <= 0) continue
        routeStopsRows.push({
          route_id: r.route_id,
          direction: s.direction,
          sequence: s.sequence,
          stop_id: numericId,
          stop_code: s.stop_id,
          stop_name: s.stop_name,
          latitude: s.latitude,
          longitude: s.longitude,
        })
      }
    }

    console.log(`Replacing route_stops for ${routes.length} routes…`)
    const routeIds = Array.from(new Set(routes.map((r) => r.route_id)))
    if (routeIds.length) {
      const inList = routeIds.map((id) => `'${id.replace(/'/g, "''")}'`).join(',')
      const delUrl = `${REST}/route_stops?route_id=in.(${encodeURIComponent(inList)})`
      const delRes = await fetch(delUrl, { method: 'DELETE', headers })
      if (!delRes.ok) {
        const txt = await delRes.text()
        throw new Error(`Delete failed for route_stops: ${delRes.status} ${txt}`)
      }
    }

    if (routeStopsRows.length) {
      const chunk = 800
      for (let i = 0; i < routeStopsRows.length; i += chunk) {
        const part = routeStopsRows.slice(i, i + chunk)
        const res = await fetch(`${REST}/route_stops`, { method: 'POST', headers, body: JSON.stringify(part) })
        if (!res.ok) {
          const text = await res.text()
          throw new Error(`Insert failed for route_stops: ${res.status} ${text}`)
        }
      }
    } else {
      console.warn(`No route stop records generated for ${city.slug}, skipping.`)
    }
  }

  console.log('\nDone. You can enable Supabase by setting SUPABASE_URL and SUPABASE_ANON_KEY in your env.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
