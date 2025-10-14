import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminCityCreateSchema } from '@/lib/api/validation'
import { serializeCity } from '@/lib/serializers'
import type { CityRecord } from '@/lib/db/city'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export async function GET() {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  if (!isSupabaseEnabled()) return successJson({ cities: [] })
  const supa = getSupabase()
  if (!supa) return successJson({ cities: [] })

  try {
    const { data, error } = await supa.from('cities').select('id,slug,name,active').order('name', { ascending: true })
    if (error) throw error
    const cities = (data ?? []) as CityRecord[]
    return successJson({ cities: cities.map((c) => serializeCity(c)) })
  } catch (err: any) {
    return errorJson('Failed to fetch cities', 500, { message: err?.message })
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const body = await request.json().catch(() => null)
  const parsed = adminCityCreateSchema.safeParse(body)
  if (!parsed.success) {
    return errorJson('Invalid city payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { data, error } = await supa
      .from('cities')
      .insert([{ slug: parsed.data.slug, name: parsed.data.name, active: parsed.data.active ?? true }])
      .select('id,slug,name,active')
      .single()
    if (error) throw error
    return successJson({ city: serializeCity(data as any) })
  } catch (err: any) {
    return errorJson('Failed to create city', 500, { message: err?.message })
  }
}
