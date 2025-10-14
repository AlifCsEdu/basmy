import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminStopCreateSchema } from '@/lib/api/validation'
import { serializeStop, type StopRecord } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export async function GET(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const { searchParams } = new URL(request.url)
  const cityIdParam = searchParams.get('cityId')
  const cityId = cityIdParam ? Number.parseInt(cityIdParam, 10) : undefined
  if (cityIdParam && Number.isNaN(cityId)) {
    return errorJson('Invalid city id', 400)
  }

  if (!isSupabaseEnabled()) {
    return successJson({ stops: [] })
  }

  const supa = getSupabase()
  if (!supa) return successJson({ stops: [] })

  try {
    // Load cities to map slug -> { id, name }
    const { data: cityRows, error: cityErr } = await supa
      .from('cities')
      .select('id,slug,name')
      .order('name', { ascending: true })
    if (cityErr) throw cityErr
    const bySlug = new Map<string, { id: number; name: string }>()
    for (const c of cityRows ?? []) bySlug.set((c as any).slug, { id: (c as any).id, name: (c as any).name })

    let query = supa
      .from('stops')
      .select('id,stop_code,city_slug,name,latitude,longitude,routes')
      .order('city_slug', { ascending: true })
      .order('name', { ascending: true })

    if (cityId) {
      const citySlug = Array.from(bySlug.entries()).find(([, v]) => v.id === cityId)?.[0]
      if (!citySlug) return successJson({ stops: [] })
      query = query.eq('city_slug', citySlug)
    }

    const { data: stopRows, error } = await query
    if (error) throw error

    const stops: StopRecord[] = (stopRows ?? []).map((row: any) => {
      const city = bySlug.get(row.city_slug)
      return {
        id: row.id ?? 0,
        cityId: city?.id ?? 0,
        code: row.stop_code ?? null,
        name: row.name,
        latitude: row.latitude,
        longitude: row.longitude,
        location: null,
        servingRoutes: (row.routes ?? []) as string[],
        facilities: [],
        active: true,
        createdAt: null,
        updatedAt: null,
      }
    })

    return successJson({ stops: stops.map(serializeStop) })
  } catch (err: any) {
    return errorJson('Failed to fetch stops', 500, { message: err?.message })
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const body = await request.json().catch(() => null)
  const parsed = adminStopCreateSchema.safeParse(body)
  if (!parsed.success) {
    return errorJson('Invalid stop payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) {
    return errorJson('Supabase is not configured', 500)
  }

  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    // Resolve city slug from cityId
    const { data: city, error: cErr } = await supa
      .from('cities')
      .select('slug')
      .eq('id', parsed.data.cityId)
      .maybeSingle()
    if (cErr) throw cErr
    if (!city?.slug) return errorJson('City not found', 404)

    const id = parsed.data.id ?? undefined
    const latitude = parsed.data.latitude
    const longitude = parsed.data.longitude
    const stop_code = parsed.data.code ?? (id ? String(id) : undefined)

    const { data: inserted, error } = await supa
      .from('stops')
      .insert([
        {
          id,
          stop_code,
          name: parsed.data.name,
          latitude,
          longitude,
          city_slug: city.slug,
          routes: parsed.data.servingRoutes ?? [],
        },
      ])
      .select('id,stop_code,city_slug,name,latitude,longitude,routes')
      .single()

    if (error) throw error

    const stop: StopRecord = {
      id: inserted!.id ?? 0,
      cityId: parsed.data.cityId,
      code: inserted!.stop_code ?? null,
      name: inserted!.name,
      latitude: inserted!.latitude,
      longitude: inserted!.longitude,
      location: null,
      servingRoutes: (inserted!.routes ?? []) as string[],
      facilities: parsed.data.facilities ?? [],
      active: parsed.data.active ?? true,
      createdAt: null,
      updatedAt: null,
    }

    return successJson({ stop: serializeStop(stop) })
  } catch (err: any) {
    return errorJson('Failed to create stop', 500, { message: err?.message })
  }
}
