import { NextRequest } from 'next/server'

import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminRouteUpdateSchema } from '@/lib/api/validation'
import { serializeRoute } from '@/lib/serializers'
import type { RouteRecord } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

type Params = Promise<{ routeId: string }>

export async function PUT(request: NextRequest, { params }: { params: Params }) {
  const { routeId } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  if (!routeId) {
    return errorJson('Invalid route id', 400)
  }

  const body = await request.json().catch(() => null)
  const parsed = adminRouteUpdateSchema.safeParse({ ...body, id: routeId })
  if (!parsed.success) {
    return errorJson('Invalid route payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const update: Record<string, unknown> = {}
    if (parsed.data.code !== undefined) update.route_code = parsed.data.code
    if (parsed.data.name !== undefined) update.name = parsed.data.name
    if (parsed.data.cityId !== undefined) {
      const { data: city, error: cErr } = await supa
        .from('cities')
        .select('slug')
        .eq('id', parsed.data.cityId)
        .maybeSingle()
      if (cErr) throw cErr
      if (!city?.slug) return errorJson('City not found', 404)
      update.city_slug = (city as any).slug
    }

    const { data, error } = await supa
      .from('routes')
      .update(update)
      .eq('route_id', routeId)
      .select('route_id,route_code,name,city_slug')
      .maybeSingle()
    if (error) throw error
    if (!data) return errorJson('Route not found', 404)

    // Map to RouteRecord for serializer
    let cityId = parsed.data.cityId
    if (cityId === undefined) {
      const { data: city, error: cErr } = await supa
        .from('cities')
        .select('id')
        .eq('slug', (data as any).city_slug)
        .maybeSingle()
      if (cErr) throw cErr
      cityId = (city as any)?.id ?? 0
    }

    const rec: RouteRecord = {
      id: (data as any).route_id,
      cityId: cityId ?? 0,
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
      active: true,
      createdAt: null,
      updatedAt: null,
    }

    return successJson({ route: serializeRoute(rec) })
  } catch (err: any) {
    return errorJson('Failed to update route', 500, { message: err?.message })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  const { routeId } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  if (!routeId) {
    return errorJson('Invalid route id', 400)
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { error } = await supa.from('routes').delete().eq('route_id', routeId)
    if (error) throw error
    return successJson({ message: 'Route deleted' })
  } catch (err: any) {
    return errorJson('Failed to delete route', 500, { message: err?.message })
  }
}
