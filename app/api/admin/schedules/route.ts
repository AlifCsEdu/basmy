import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminScheduleCreateSchema } from '@/lib/api/validation'
import { serializeSchedule, type ScheduleRecord } from '@/lib/serializers'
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

  if (!isSupabaseEnabled()) return successJson({ schedules: [] })
  const supa = getSupabase()
  if (!supa) return successJson({ schedules: [] })

  try {
    let query = supa
      .from('schedules')
      .select(
        'id,city_id:cityId,route_code:routeCode,route_name:routeName,day_description:dayDescription,paired_type:pairedType,direction_name:directionName,departure_time:departureTime,all_times:allTimes,schedule_image:scheduleImage,active'
      )
      .order('city_id', { ascending: true })
      .order('route_code', { ascending: true })
      .order('direction_name', { ascending: true })
      .order('departure_time', { ascending: true })

    if (cityId) query = query.eq('city_id', cityId)

    const { data, error } = await query
    if (error) throw error
    return successJson({ schedules: (data ?? []).map((s: any) => serializeSchedule(s as any)) })
  } catch (err: any) {
    return errorJson('Failed to fetch schedules', 500, { message: err?.message })
  }
}

export async function POST(request: Request) {
  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const body = await request.json().catch(() => null)
  const parsed = adminScheduleCreateSchema.safeParse(body)
  if (!parsed.success) {
    return errorJson('Invalid schedule payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const payload = {
      city_id: parsed.data.cityId,
      route_code: parsed.data.routeCode,
      route_name: parsed.data.routeName,
      day_description: parsed.data.dayDescription,
      paired_type: parsed.data.pairedType ?? null,
      direction_name: parsed.data.directionName,
      departure_time: parsed.data.departureTime,
      all_times: parsed.data.allTimes ?? null,
      schedule_image: parsed.data.scheduleImage ?? null,
      active: parsed.data.active ?? true,
    }

    const { data, error } = await supa
      .from('schedules')
      .insert([payload])
      .select(
        'id,city_id:cityId,route_code:routeCode,route_name:routeName,day_description:dayDescription,paired_type:pairedType,direction_name:directionName,departure_time:departureTime,all_times:allTimes,schedule_image:scheduleImage,active'
      )
      .single()
    if (error) throw error
    return successJson({ schedule: serializeSchedule(data as any) })
  } catch (err: any) {
    return errorJson('Failed to create schedule', 500, { message: err?.message })
  }
}
