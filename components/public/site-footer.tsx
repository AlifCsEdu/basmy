import Link from 'next/link'

const FOOTER_LINKS = [
  { href: '/about', label: 'Mengenai' },
  { href: '/feedback', label: 'Maklum balas' },
  { href: '/privacy', label: 'Privasi' },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)]/40 bg-[#04050d]/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 text-sm text-white/65 sm:flex-row sm:items-start sm:justify-between sm:px-6 lg:px-10">
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-[0.35em] text-white/45">Bas.my</p>
          <p className="max-w-sm text-white/70">
            Platform perancang perjalanan awam untuk Kelantan dan wilayah berhampiran, diinspirasikan daripada aplikasi
            transit global.
          </p>
          <p className="text-xs text-white/45">© {new Date().getFullYear()} Bas.my. Semua hak cipta terpelihara.</p>
        </div>
        <div className="flex gap-10 text-sm">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.35em] text-white/45">Pautan</p>
            <nav className="flex flex-col gap-2 text-white/70">
              {FOOTER_LINKS.map((link) => (
                <Link key={link.href} href={link.href} className="transition hover:text-white">
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.35em] text-white/45">Ikuti</p>
            <div className="flex flex-col gap-2 text-white/70">
              <a href="https://instagram.com" className="transition hover:text-white">
                Instagram
              </a>
              <a href="https://facebook.com" className="transition hover:text-white">
                Facebook
              </a>
              <a href="https://x.com" className="transition hover:text-white">
                X (Twitter)
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
