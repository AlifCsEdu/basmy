"use client"

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from '@/lib/i18n/context'
import { CitySwitcher } from '@/components/public/city-switcher'

export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const { locale, setLocale, t } = useTranslation()

  const NAV_LINKS = [
    { href: '/', label: t.nav.home },
    { href: '/cities/kota-bharu', label: t.nav.cities },
    { href: '/planner', label: t.nav.planner },
    { href: '/admin', label: 'Admin' },
  ]

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)]/40 bg-[#050611]/80 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3 text-white">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--brand)]/20 text-lg font-semibold text-[var(--brand)]">
            B
          </span>
          <span className="flex flex-col">
            <span className="text-xs uppercase tracking-[0.4em] text-white/50">Bas.my</span>
            <span className="text-base font-semibold">Mobiliti Kelantan</span>
          </span>
        </Link>

        <div className="hidden items-center gap-4 md:flex">
          <nav className="flex items-center gap-3 text-sm">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <motion.div key={item.href} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Link
                    href={item.href}
                    className={`rounded-full px-4 py-1.5 transition ${
                      active
                        ? 'border border-pink-500/60 bg-pink-500/15 text-white'
                        : 'border border-transparent text-white/70 hover:border-pink-500/40 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                </motion.div>
              )
            })}
          </nav>

          <CitySwitcher variant="header" align="right" size="sm" testId="city-switcher-header" />

          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1">
            <button
              onClick={() => setLocale('en')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                locale === 'en'
                  ? 'bg-pink-500 text-white shadow-lg shadow-pink-500/25'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLocale('ms')}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                locale === 'ms'
                  ? 'bg-pink-500 text-white shadow-lg shadow-pink-500/25'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              BM
            </button>
          </div>
        </div>

        <button
          type="button"
          aria-label="Toggle navigation"
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 text-white transition hover:border-pink-500/30 md:hidden"
        >
          <span className="sr-only">Toggle navigation</span>
          <div className="flex flex-col items-center gap-1.5">
            <motion.span
              animate={open ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
              className="block h-0.5 w-5 rounded-full bg-white"
            />
            <motion.span
              animate={open ? { opacity: 0 } : { opacity: 1 }}
              className="block h-0.5 w-5 rounded-full bg-white"
            />
            <motion.span
              animate={open ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
              className="block h-0.5 w-5 rounded-full bg-white"
            />
          </div>
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-[var(--border)]/40 bg-[#050611]/95 md:hidden"
          >
            <div className="px-4 pb-6 pt-4">
              <nav className="flex flex-col gap-3 text-sm">
                {NAV_LINKS.map((item, i) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        className={`block rounded-2xl px-4 py-3 transition ${
                          active
                            ? 'border border-pink-500/60 bg-pink-500/15 text-white'
                            : 'border border-white/10 bg-white/5 text-white/75 hover:border-pink-500/40 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </motion.div>
                  )
                })}
              </nav>

              <div className="mt-4">
                <CitySwitcher variant="form" align="left" />
              </div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="mt-4 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-3"
              >
                <span className="text-xs text-white/50">Language:</span>
                <div className="flex flex-1 items-center gap-2">
                  <button
                    onClick={() => setLocale('en')}
                    className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition ${
                      locale === 'en'
                        ? 'bg-pink-500 text-white shadow-lg shadow-pink-500/25'
                        : 'bg-white/10 text-white/60 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => setLocale('ms')}
                    className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition ${
                      locale === 'ms'
                        ? 'bg-pink-500 text-white shadow-lg shadow-pink-500/25'
                        : 'bg-white/10 text-white/60 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    Bahasa Malaysia
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
