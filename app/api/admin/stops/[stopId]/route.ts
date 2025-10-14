import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminStopUpdateSchema } from '@/lib/api/validation'
import { serializeStop, type StopRecord } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'
import type { NextRequest } from 'next/server'

interface Params {
  stopId: string
}

export async function PUT(request: NextRequest, context: { params: Promise<Params> }) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const { stopId: stopIdStr } = await context.params
  const stopId = Number.parseInt(stopIdStr, 10)
  if (Number.isNaN(stopId)) {
    return errorJson('Invalid stop id', 400)
  }

  const body = await request.json().catch(() => null)
  const parsed = adminStopUpdateSchema.safeParse({ ...body, id: stopId })
  if (!parsed.success) {
    return errorJson('Invalid stop payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const update: any = {}
    if (parsed.data.code !== undefined) update.stop_code = parsed.data.code
    if (parsed.data.name !== undefined) update.name = parsed.data.name
    if (parsed.data.latitude !== undefined) update.latitude = parsed.data.latitude
    if (parsed.data.longitude !== undefined) update.longitude = parsed.data.longitude
    if (parsed.data.servingRoutes !== undefined) update.routes = parsed.data.servingRoutes

    if (parsed.data.cityId !== undefined) {
      const { data: city, error: cErr } = await supa
        .from('cities')
        .select('slug')
        .eq('id', parsed.data.cityId)
        .maybeSingle()
      if (cErr) throw cErr
      if (!city?.slug) return errorJson('City not found', 404)
      update.city_slug = city.slug
    }

    const { data, error } = await supa
      .from('stops')
      .update(update)
      .eq('id', stopId)
      .select('id,stop_code,city_slug,name,latitude,longitude,routes')
      .maybeSingle()
    if (error) throw error
    if (!data) return errorJson('Stop not found', 404)

    // map back to StopRecord
    let cityId = parsed.data.cityId
    if (cityId === undefined) {
      const { data: city, error: cErr } = await supa
        .from('cities')
        .select('id')
        .eq('slug', (data as any).city_slug)
        .maybeSingle()
      if (cErr) throw cErr
      cityId = city?.id ?? 0
    }

    const stop: StopRecord = {
      id: (data as any).id ?? 0,
      cityId: cityId ?? 0,
      code: (data as any).stop_code ?? null,
      name: (data as any).name,
      latitude: (data as any).latitude,
      longitude: (data as any).longitude,
      location: null,
      servingRoutes: ((data as any).routes ?? []) as string[],
      facilities: parsed.data.facilities ?? [],
      active: parsed.data.active ?? true,
      createdAt: null,
      updatedAt: null,
    }

    return successJson({ stop: serializeStop(stop) })
  } catch (err: any) {
    return errorJson('Failed to update stop', 500, { message: err?.message })
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<Params> }) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const { stopId: stopIdStr } = await context.params
  const stopId = Number.parseInt(stopIdStr, 10)
  if (Number.isNaN(stopId)) {
    return errorJson('Invalid stop id', 400)
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { error } = await supa.from('stops').delete().eq('id', stopId)
    if (error) throw error
    return successJson({ message: 'Stop deleted' })
  } catch (err: any) {
    return errorJson('Failed to delete stop', 500, { message: err?.message })
  }
}
