import { NextRequest } from 'next/server'

import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminCityUpdateSchema } from '@/lib/api/validation'
import { serializeCity } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

type Params = Promise<{ cityId: string }>

export async function PUT(request: NextRequest, { params }: { params: Params }) {
  const { cityId: cityIdParam } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const cityId = Number.parseInt(cityIdParam, 10)
  if (Number.isNaN(cityId)) {
    return errorJson('Invalid city id', 400)
  }

  const body = await request.json().catch(() => null)
  const parsed = adminCityUpdateSchema.safeParse({ ...body, id: cityId })
  if (!parsed.success) {
    return errorJson('Invalid city payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const update: Record<string, unknown> = {}
    if (parsed.data.slug !== undefined) update.slug = parsed.data.slug
    if (parsed.data.name !== undefined) update.name = parsed.data.name
    if (parsed.data.active !== undefined) update.active = parsed.data.active

    const { data, error } = await supa
      .from('cities')
      .update(update)
      .eq('id', cityId)
      .select('id,slug,name,active')
      .maybeSingle()
    if (error) throw error
    if (!data) return errorJson('City not found', 404)
    return successJson({ city: serializeCity(data as any) })
  } catch (err: any) {
    return errorJson('Failed to update city', 500, { message: err?.message })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  const { cityId: cityIdParam } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const cityId = Number.parseInt(cityIdParam, 10)
  if (Number.isNaN(cityId)) {
    return errorJson('Invalid city id', 400)
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { error } = await supa.from('cities').delete().eq('id', cityId)
    if (error) throw error
    return successJson({ message: 'City deleted' })
  } catch (err: any) {
    return errorJson('Failed to delete city', 500, { message: err?.message })
  }
}
