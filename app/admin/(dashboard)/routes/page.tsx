import { requireAdminSession } from '@/lib/auth/session'
import { RoutesManager, type AdminRouteRecord } from '@/components/admin/routes-manager'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export default async function AdminRoutesPage() {
  await requireAdminSession()

  if (!isSupabaseEnabled()) return <RoutesManager routes={[]} cities={[]} />
  const supa = getSupabase()
  if (!supa) return <RoutesManager routes={[]} cities={[]} />

  const [{ data: cities, error: cityErr }, { data: routeRows, error: routeErr }] = await Promise.all([
    supa.from('cities').select('id,slug,name').order('name', { ascending: true }),
    supa
      .from('routes')
      .select('route_id,route_code,name,city_slug')
      .order('city_slug', { ascending: true })
      .order('route_code', { ascending: true }),
  ])

  if (cityErr || routeErr) return <RoutesManager routes={[]} cities={[]} />

  const bySlug = new Map<string, { id: number; name: string }>()
  for (const c of cities ?? []) bySlug.set((c as any).slug, { id: (c as any).id, name: (c as any).name })

  const data: AdminRouteRecord[] = (routeRows ?? []).map((row: any) => {
    const city = bySlug.get(row.city_slug)
    return {
      id: row.route_id as string,
      cityId: city?.id ?? 0,
      cityName: city?.name ?? '',
      code: row.route_code as string,
      name: row.name as string,
      directionId: 1,
      directionName: '',
      originStop: '',
      destinationStop: '',
      stopCount: 0,
      distanceMeters: null,
      color: null,
      active: true,
      updatedAt: new Date().toISOString(),
    }
  })

  const cityOptions = (cities ?? []).map((c: any) => ({ id: c.id, name: c.name }))

  return <RoutesManager routes={data} cities={cityOptions} />
}
