import Link from 'next/link'

import { requireAdminSession } from '@/lib/auth/session'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'

type DashboardRoute = { id: string; code: string; name: string; cityId: number; cityName: string; updatedAt: string }
type DashboardStop = { id: number; name: string; cityId: number; cityName: string; updatedAt: string }
type DashboardSchedule = { id: number; cityId: number; routeCode: string; routeName: string; dayDescription: string; createdAt: string }

async function loadDashboardData() {
  if (!isSupabaseEnabled()) {
    return { stats: { cities: 0, routes: 0, stops: 0, schedules: 0 }, recent: { routes: [], stops: [], schedules: [] } }
  }
  const supa = getSupabase()
  if (!supa) {
    return { stats: { cities: 0, routes: 0, stops: 0, schedules: 0 }, recent: { routes: [], stops: [], schedules: [] } }
  }

  const [cCities, cRoutes, cStops, cSchedules] = await Promise.all([
    supa.from('cities').select('*', { count: 'exact', head: true }),
    supa.from('routes').select('*', { count: 'exact', head: true }),
    supa.from('stops').select('*', { count: 'exact', head: true }),
    supa.from('schedules').select('*', { count: 'exact', head: true }),
  ])

  const [{ data: cityRows }, { data: routeRows }, { data: stopRows }, { data: schedRows }] = await Promise.all([
    supa.from('cities').select('id,slug,name'),
    supa.from('routes').select('route_id,route_code,name,city_slug').limit(5),
    supa.from('stops').select('id,name,city_slug').limit(5),
    supa
      .from('schedules')
      .select('id,cityId,routeCode,routeName,dayDescription')
      .limit(5),
  ])

  const bySlug = new Map<string, { id: number; name: string }>()
  for (const c of cityRows ?? []) bySlug.set((c as any).slug, { id: (c as any).id, name: (c as any).name })

  const nowIso = new Date().toISOString()
  const recentRoutes: DashboardRoute[] = (routeRows ?? []).map((r: any) => ({
    id: r.route_id,
    code: r.route_code,
    name: r.name,
    cityId: bySlug.get(r.city_slug)?.id ?? 0,
    cityName: bySlug.get(r.city_slug)?.name ?? '',
    updatedAt: nowIso,
  }))
  const recentStops: DashboardStop[] = (stopRows ?? []).map((s: any) => ({
    id: s.id,
    name: s.name,
    cityId: bySlug.get(s.city_slug)?.id ?? 0,
    cityName: bySlug.get(s.city_slug)?.name ?? '',
    updatedAt: nowIso,
  }))
  const recentSchedules: DashboardSchedule[] = (schedRows ?? []).map((s: any) => ({
    id: s.id,
    cityId: s.cityId,
    routeCode: s.routeCode,
    routeName: s.routeName,
    dayDescription: s.dayDescription,
    createdAt: nowIso,
  }))

  return {
    stats: {
      cities: cCities.count ?? 0,
      routes: cRoutes.count ?? 0,
      stops: cStops.count ?? 0,
      schedules: cSchedules.count ?? 0,
    },
    recent: { routes: recentRoutes, stops: recentStops, schedules: recentSchedules },
  }
}

function formatDate(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

export default async function AdminDashboardPage() {
  await requireAdminSession()
  const { stats, recent } = await loadDashboardData()

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-lg font-semibold text-white">Status operasi</h2>
        <p className="text-sm text-white/60">
          Tinjauan ringkas untuk membantu anda memantau bandar, laluan, hentian dan jadual bas komuniti.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Bandar aktif" value={stats.cities} href="/admin/cities" accent="bg-[var(--brand)]/25" />
          <StatCard label="Jumlah laluan" value={stats.routes} href="/admin/routes" accent="bg-[var(--brand)]/25" />
          <StatCard label="Jumlah hentian" value={stats.stops} href="/admin/stops" accent="bg-[var(--brand)]/25" />
          <StatCard label="Jadual tersedia" value={stats.schedules} href="/admin/schedules" accent="bg-[var(--brand)]/25" />
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Panel title="Kemas kini laluan">
          {recent.routes.length ? (
            <ul className="space-y-3 text-sm text-white/80">
              {recent.routes.map((route: DashboardRoute) => (
                <li key={route.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-white">
                        {route.code} · {route.name}
                      </p>
                      <p className="text-xs text-white/60">
                        {route.cityName} · Dikemas kini {formatDate(route.updatedAt)}
                      </p>
                    </div>
                    <Link
                      href={`/admin/routes?cityId=${route.cityId}&highlight=${route.id}`}
                      className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/70 transition hover:border-white/40 hover:text-white"
                    >
                      Lihat
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="Belum ada laluan direkodkan." />
          )}
        </Panel>

        <Panel title="Kemaskini hentian">
          {recent.stops.length ? (
            <ul className="space-y-3 text-sm text-white/80">
              {recent.stops.map((stop: DashboardStop) => (
                <li key={stop.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-white">{stop.name}</p>
                      <p className="text-xs text-white/60">
                        {stop.cityName} · Dikemas kini {formatDate(stop.updatedAt)}
                      </p>
                    </div>
                    <Link
                      href={`/admin/stops?cityId=${stop.cityId}&highlight=${stop.id}`}
                      className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/70 transition hover:border-white/40 hover:text-white"
                    >
                      Lihat
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="Belum ada hentian direkodkan." />
          )}
        </Panel>

        <Panel title="Jadual terbaharu">
          {recent.schedules.length ? (
            <ul className="space-y-3 text-sm text-white/80">
              {recent.schedules.map((schedule: DashboardSchedule) => (
                <li key={schedule.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {schedule.routeCode} · {schedule.routeName}
                      </p>
                      <p className="text-xs text-white/60">
                        {schedule.dayDescription} · Tambah {formatDate(schedule.createdAt)}
                      </p>
                    </div>
                    <Link
                      href={`/admin/schedules?cityId=${schedule.cityId}&highlight=${schedule.id}`}
                      className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/70 transition hover:border-white/40 hover:text-white"
                    >
                      Lihat
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message="Belum ada jadual direkodkan." />
          )}
        </Panel>

        <Panel title="Tindakan pantas">
          <div className="grid gap-3 text-sm text-white/80">
            <QuickAction href="/admin/cities" label="Tambah bandar baharu" description="Sediakan slug dan status aktif" />
            <QuickAction href="/admin/routes" label="Daftar laluan" description="Masukkan maklumat laluan dan arah" />
            <QuickAction href="/admin/stops" label="Import hentian" description="Tambah koordinat GPS dan kemudahan" />
            <QuickAction href="/admin/schedules" label="Kemaskini jadual" description="Masukkan waktu berlepas mengikut hari" />
          </div>
        </Panel>
      </section>
    </div>
  )
}

type StatCardProps = {
  label: string
  value: number
  href: string
  accent: string
}

function StatCard({ label, value, href, accent }: StatCardProps) {
  return (
    <Link
      href={href}
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-white/30 hover:bg-white/10"
    >
      <div className={`absolute right-0 top-0 h-32 w-32 translate-x-1/3 -translate-y-1/3 rounded-full blur-3xl ${accent}`} />
      <p className="text-xs uppercase tracking-[0.3em] text-white/50">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
      <span className="mt-3 inline-flex items-center text-xs text-white/60 transition group-hover:text-white">
        Urus {label.toLowerCase()} →
      </span>
    </Link>
  )
}

type PanelProps = {
  title: string
  children: React.ReactNode
}

function Panel({ title, children }: PanelProps) {
  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
      <h3 className="text-base font-semibold text-white">{title}</h3>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  )
}

type EmptyStateProps = {
  message: string
}

function EmptyState({ message }: EmptyStateProps) {
  return <p className="rounded-xl border border-white/10 bg-transparent px-4 py-6 text-sm text-white/50">{message}</p>
}

type QuickActionProps = {
  href: string
  label: string
  description: string
}

function QuickAction({ href, label, description }: QuickActionProps) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 transition hover:border-white/30 hover:bg-white/10"
    >
      <div>
        <p className="font-semibold text-white">{label}</p>
        <p className="text-xs text-white/60">{description}</p>
      </div>
      <span className="text-sm text-white/60">→</span>
    </Link>
  )
}
