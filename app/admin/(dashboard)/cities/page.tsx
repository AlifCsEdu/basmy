import { requireAdminSession } from '@/lib/auth/session'
import { CitiesManager, type AdminCity } from '@/components/admin/cities-manager'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

export default async function AdminCitiesPage() {
  await requireAdminSession()

  if (!isSupabaseEnabled()) return <CitiesManager cities={[]} />
  const supa = getSupabase()
  if (!supa) return <CitiesManager cities={[]} />

  const { data, error } = await supa.from('cities').select('id,slug,name,active').order('name', { ascending: true })
  if (error) return <CitiesManager cities={[]} />

  const nowIso = new Date().toISOString()
  const mapped: AdminCity[] = (data ?? []).map((c: any) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    active: c.active ?? true,
    createdAt: nowIso,
    updatedAt: nowIso,
  }))

  return <CitiesManager cities={mapped} />
}
