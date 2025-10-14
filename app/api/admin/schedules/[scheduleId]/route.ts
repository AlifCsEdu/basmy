import { NextRequest } from 'next/server'

import { requireAdminApi } from '@/lib/api/admin'
import { successJson, errorJson } from '@/lib/api/response'
import { adminScheduleUpdateSchema } from '@/lib/api/validation'
import { serializeSchedule } from '@/lib/serializers'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

type Params = Promise<{ scheduleId: string }>

export async function PUT(request: NextRequest, { params }: { params: Params }) {
  const { scheduleId: scheduleIdParam } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const scheduleId = Number.parseInt(scheduleIdParam, 10)
  if (Number.isNaN(scheduleId)) {
    return errorJson('Invalid schedule id', 400)
  }

  const body = await request.json().catch(() => null)
  const parsed = adminScheduleUpdateSchema.safeParse({ ...body, id: scheduleId })
  if (!parsed.success) {
    return errorJson('Invalid schedule payload', 400, parsed.error.flatten())
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const update: Record<string, unknown> = {}
    const d = parsed.data
    if (d.cityId !== undefined) update.city_id = d.cityId
    if (d.routeCode !== undefined) update.route_code = d.routeCode
    if (d.routeName !== undefined) update.route_name = d.routeName
    if (d.dayDescription !== undefined) update.day_description = d.dayDescription
    if (d.pairedType !== undefined) update.paired_type = d.pairedType ?? null
    if (d.directionName !== undefined) update.direction_name = d.directionName
    if (d.departureTime !== undefined) update.departure_time = d.departureTime
    if (d.allTimes !== undefined) update.all_times = d.allTimes ?? null
    if (d.scheduleImage !== undefined) update.schedule_image = d.scheduleImage ?? null
    if (d.active !== undefined) update.active = d.active

    const { data, error } = await supa
      .from('schedules')
      .update(update)
      .eq('id', scheduleId)
      .select('id,city_id:cityId,route_code:routeCode,route_name:routeName,day_description:dayDescription,paired_type:pairedType,direction_name:directionName,departure_time:departureTime,all_times:allTimes,schedule_image:scheduleImage,active')
      .maybeSingle()
    if (error) throw error
    if (!data) return errorJson('Schedule not found', 404)
    return successJson({ schedule: serializeSchedule(data as any) })
  } catch (err: any) {
    return errorJson('Failed to update schedule', 500, { message: err?.message })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Params }) {
  const { scheduleId: scheduleIdParam } = await params

  const guard = await requireAdminApi()
  if (!guard.ok) {
    return guard.response
  }

  const scheduleId = Number.parseInt(scheduleIdParam, 10)
  if (Number.isNaN(scheduleId)) {
    return errorJson('Invalid schedule id', 400)
  }

  if (!isSupabaseEnabled()) return errorJson('Supabase is not configured', 500)
  const supa = getSupabase()
  if (!supa) return errorJson('Supabase client unavailable', 500)

  try {
    const { error } = await supa.from('schedules').delete().eq('id', scheduleId)
    if (error) throw error
    return successJson({ message: 'Schedule deleted' })
  } catch (err: any) {
    return errorJson('Failed to delete schedule', 500, { message: err?.message })
  }
}
