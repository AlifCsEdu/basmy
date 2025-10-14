import Link from 'next/link'

import { requireAdminSession } from '@/lib/auth/session'
import { getSupabase, isSupabaseEnabled } from '@/lib/supabase/client'
import { SidebarNav } from '@/components/admin/sidebar-nav'
import { adminNavLinks } from '@/lib/admin/nav-links'

async function loadSidebarStats() {
  if (!isSupabaseEnabled()) return { cities: 0, routes: 0, stops: 0, schedules: 0 }
  const supa = getSupabase()
  if (!supa) return { cities: 0, routes: 0, stops: 0, schedules: 0 }

  const [c1, c2, c3, c4] = await Promise.all([
    supa.from('cities').select('*', { count: 'exact', head: true }),
    supa.from('routes').select('*', { count: 'exact', head: true }),
    supa.from('stops').select('*', { count: 'exact', head: true }),
    supa.from('schedules').select('*', { count: 'exact', head: true }),
  ])

  return {
    cities: c1.count ?? 0,
    routes: c2.count ?? 0,
    stops: c3.count ?? 0,
    schedules: c4.count ?? 0,
  }
}

type AdminShellProps = {
  children: React.ReactNode
}

export default async function AdminShell({ children }: AdminShellProps) {
  const session = await requireAdminSession()
  const stats = await loadSidebarStats()

  const navItems = adminNavLinks.map((link) => ({
    ...link,
    count:
      link.href === '/admin/cities'
        ? stats.cities
        : link.href === '/admin/routes'
        ? stats.routes
        : link.href === '/admin/stops'
        ? stats.stops
        : link.href === '/admin/schedules'
        ? stats.schedules
        : undefined,
  }))

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-[#0b031a] via-[#120323] to-[#05010f] text-white">
      <aside className="hidden w-80 flex-col border-r border-[var(--border)]/40 bg-black/40 p-7 lg:flex">
        <Link href="/admin" className="mb-8 block">
          <div className="text-sm uppercase tracking-[0.4em] text-white/50">Bas.my</div>
          <div className="mt-1 text-2xl font-semibold">Admin Panel</div>
        </Link>

        <nav className="flex-1 space-y-6 text-sm text-white/70">
          <section>
            <p className="text-xs uppercase tracking-[0.3em] text-white/40">Navigasi</p>
            <SidebarNav items={navItems} />
          </section>

          <section>
            <p className="text-xs uppercase tracking-[0.3em] text-white/40">Profil</p>
            <div className="relative mt-3 overflow-hidden rounded-2xl border border-[var(--brand)]/40 bg-gradient-to-br from-[var(--brand)]/20 via-transparent to-transparent p-[1px]">
              <div className="rounded-2xl bg-black/60 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--brand)]/30 text-sm font-semibold text-[var(--brand)]">
                    {session.payload.email.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{session.payload.email}</p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand)]/15 px-2 py-0.5 text-[10px] uppercase tracking-[0.3em] text-[var(--brand)]/90">
                      {session.payload.role}
                    </span>
                  </div>
                </div>
                <form action="/api/admin/logout" method="post" className="mt-4">
                  <button
                    type="submit"
                    className="w-full rounded-full border border-[var(--brand)]/60 px-3 py-2 text-xs font-semibold text-[var(--brand)] transition hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                  >
                    Log keluar
                  </button>
                </form>
              </div>
            </div>
          </section>
        </nav>

        <p className="mt-auto text-xs text-white/40">© {new Date().getFullYear()} Bas.my</p>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--brand)]/25 bg-[#0d031d]/80 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4 lg:px-12">
            <Link href="/admin" className="flex items-center gap-3 text-white transition hover:text-[var(--brand)]">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand)]/20 text-lg font-semibold text-[var(--brand)]">
                B
              </span>
              <span>
                <span className="block text-xs uppercase tracking-[0.4em] text-white/50">Panel kawalan</span>
                <span className="block text-base font-semibold">Bas.my Admin</span>
              </span>
            </Link>
            <div className="hidden items-center gap-2 text-sm text-white/60 md:flex">
              <Link
                href="/"
                className="rounded-full border border-transparent px-4 py-1.5 transition hover:border-[var(--brand)]/40 hover:text-[var(--brand)]"
              >
                Laman utama
              </Link>
              <Link
                href="/planner"
                className="rounded-full border border-transparent px-4 py-1.5 transition hover:border-[var(--brand)]/40 hover:text-[var(--brand)]"
              >
                Perancang
              </Link>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brand)]/40 bg-[var(--brand)]/15 px-3 py-1 text-xs text-white/70">
              <span className="h-2 w-2 rounded-full bg-[var(--brand)] animate-pulse" />
              <span>Online</span>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8 lg:px-12">
          {children}
        </main>
      </div>
    </div>
  )
}
