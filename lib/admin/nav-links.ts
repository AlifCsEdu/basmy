export type AdminNavLink = {
  href: string
  label: string
  description: string
}

export const adminNavLinks: AdminNavLink[] = [
  { href: '/admin', label: 'Ringkasan', description: 'Status operasi, aktiviti terkini' },
  { href: '/admin/cities', label: 'Bandar', description: 'Urus senarai bandar' },
  { href: '/admin/routes', label: 'Laluan', description: 'Konfigurasi laluan bas' },
  { href: '/admin/stops', label: 'Hentian', description: 'Penyelenggaraan hentian' },
  { href: '/admin/schedules', label: 'Jadual', description: 'Waktu perjalanan' },
]
