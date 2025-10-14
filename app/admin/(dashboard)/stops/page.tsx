import { requireAdminSession } from '@/lib/auth/session'
import { StopsManager, type AdminStopRecord } from '@/components/admin/stops-manager'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export default async function AdminStopsPage() {
  await requireAdminSession()

  if (!isSupabaseEnabled()) {
    return <StopsManager stops={[]} cities={[]} />
  }

  const supa = getSupabase()
  if (!supa) return <StopsManager stops={[]} cities={[]} />

  const [{ data: cities, error: cityErr }, { data: stopRows, error: stopErr }] = await Promise.all([
    supa.from('cities').select('id,slug,name').order('name', { ascending: true }),
    supa
      .from('stops')
      .select('id,stop_code,city_slug,name,latitude,longitude,routes')
      .order('city_slug', { ascending: true })
      .order('name', { ascending: true }),
  ])

  if (cityErr || stopErr) {
    return <StopsManager stops={[]} cities={[]} />
  }

  const bySlug = new Map<string, { id: number; name: string }>()
  for (const c of cities ?? []) {
    const row = c as any
    bySlug.set(row.slug, { id: row.id, name: row.name })
  }

  const stopData: AdminStopRecord[] = (stopRows ?? []).map((row: any) => {
    const city = bySlug.get(row.city_slug)
    return {
      id: row.id ?? 0,
      cityId: city?.id ?? 0,
      cityName: city?.name ?? '',
      code: row.stop_code ?? null,
      name: row.name,
      latitude: row.latitude,
      longitude: row.longitude,
      location: null,
      servingRoutes: (row.routes ?? []) as string[],
      facilities: [],
      active: true,
      updatedAt: new Date().toISOString(),
    }
  })

  const cityOptions = (cities ?? []).map((city: any) => ({ id: city.id, name: city.name }))

  return <StopsManager stops={stopData} cities={cityOptions} />
}
