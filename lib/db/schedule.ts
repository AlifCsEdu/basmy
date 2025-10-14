import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export async function getSchedulesForRoute(cityId: number, routeCode: string) {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('schedules')
          .select(
            'id,city_id:cityId,route_code:routeCode,route_name:routeName,day_description:dayDescription,paired_type:pairedType,direction_name:directionName,departure_time:departureTime,all_times:allTimes,schedule_image:scheduleImage,active'
          )
          .eq('city_id', cityId)
          .eq('route_code', routeCode)
          .eq('active', true)
          .order('departure_time', { ascending: true })
        if (error) throw error
        return data ?? []
      } catch (error) {
        console.warn('[db/schedule] Supabase getSchedulesForRoute failed', error)
      }
    }
  }
  return []
}

export async function getSchedulesForRouteDirection(
  cityId: number,
  routeCode: string,
  directionName: string
) {
  if (isSupabaseEnabled()) {
    const supa = getSupabase()
    if (supa) {
      try {
        const { data, error } = await supa
          .from('schedules')
          .select(
            'id,city_id:cityId,route_code:routeCode,route_name:routeName,day_description:dayDescription,paired_type:pairedType,direction_name:directionName,departure_time:departureTime,all_times:allTimes,schedule_image:scheduleImage,active'
          )
          .eq('city_id', cityId)
          .eq('route_code', routeCode)
          .eq('direction_name', directionName)
          .eq('active', true)
          .order('departure_time', { ascending: true })
        if (error) throw error
        return data ?? []
      } catch (error) {
        console.warn('[db/schedule] Supabase getSchedulesForRouteDirection failed', error)
      }
    }
  }
  return []
}
