import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminRouteCreateSchema } from '@/lib/api/validation'
import { serializeRoute } from '@/lib/serializers'
import type { RouteRecord } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export async function GET() {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  if (!isSupabaseEnabled()) return successJson({ routes: [] })
  const supa = getSupabase()
  if (!supa) return successJson({ routes: [] })

  try {
    const [{ data: cities, error: cErr }, { data: rows, error: rErr }] = await Promise.all([
      supa.from('cities').select('id,slug,name'),
      supa.from('routes').select('route_id,route_code,name,city_slug').order('city_slug', { ascending: true }).order('route_code', { ascending: true }),
    ])
    if (cErr) throw cErr
    if (rErr) throw rErr
    const bySlug = new Map<string, { id: number; name: string }>()
    for (const c of cities ?? []) bySlug.set((c as any).slug, { id: (c as any).id, name: (c as any).name })

    const routes = (rows ?? []).map((row: any) => {
      const city = bySlug.get(row.city_slug)
      const rec: RouteRecord = {
        id: row.route_id,
        cityId: city?.id ?? 0,
        code: row.route_code,
        name: row.name,
        directionId: 1,
        directionName: '',
        originStop: null,
        destinationStop: null,
        stopCount: null,
        distanceMeters: null,
        geometry: null,
        color: null,
        active: true,
        createdAt: null,
        updatedAt: null,
      }
      return rec
    })

    return successJson({ routes: routes.map((r: RouteRecord) => serializeRoute(r)) })
  } catch (err: any) {
    return errorJson('Failed to fetch routes', 500, { message: err?.message })
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const body = await request.json().catch(() => null)
  const parsed = adminRouteCreateSchema.safeParse(body)
  if (!parsed.success) {
    return errorJson('Invalid route payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { data: city, error: cErr } = await supa
      .from('cities')
      .select('slug')
      .eq('id', parsed.data.cityId)
      .maybeSingle()
    if (cErr) throw cErr
    if (!city?.slug) return errorJson('City not found', 404)

    // Choose a route_id (stable) — default to route code
    const route_id = parsed.data.code

    const { data, error } = await supa
      .from('routes')
      .insert([{ route_id, route_code: parsed.data.code, name: parsed.data.name, city_slug: (city as any).slug }])
      .select('route_id,route_code,name,city_slug')
      .single()
    if (error) throw error

    const rec: RouteRecord = {
      id: (data as any).route_id,
      cityId: parsed.data.cityId,
      code: (data as any).route_code,
      name: (data as any).name,
      directionId: 1,
      directionName: '',
      originStop: null,
      destinationStop: null,
      stopCount: null,
      distanceMeters: null,
      geometry: null,
      color: parsed.data.color ?? null,
      active: parsed.data.active ?? true,
      createdAt: null,
      updatedAt: null,
    }
    return successJson({ route: serializeRoute(rec) })
  } catch (err: any) {
    return errorJson('Failed to create route', 500, { message: err?.message })
  }
}
