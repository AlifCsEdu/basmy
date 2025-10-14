"use client"
import Link from 'next/link'
import { motion } from 'framer-motion'
import { useTranslation } from '@/lib/i18n/context'

export function HeroSection() {
  const { t } = useTranslation()
  
  const heroStats = [
    { label: t.hero.stats.cities.label, value: t.hero.stats.cities.value, detail: t.hero.stats.cities.detail },
    { label: t.hero.stats.stops.label, value: t.hero.stats.stops.value, detail: t.hero.stats.stops.detail },
    { label: t.hero.stats.routes.label, value: t.hero.stats.routes.value, detail: t.hero.stats.routes.detail },
  ]
  return (
    <header className="relative isolate mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 pb-10 pt-16 sm:px-6 sm:pt-20 lg:px-10 lg:pb-14">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/2 top-[-6rem] h-[32rem] w-[32rem] -translate-x-1/2 rounded-full bg-[var(--brand)]/12 blur-[160px]" />
        <div className="absolute left-[-10%] top-16 h-72 w-72 rounded-full bg-[var(--accent)]/16 blur-[140px]" />
        <div className="absolute right-[-15%] top-24 h-80 w-80 rounded-full bg-[#4f5bd5]/18 blur-[160px]" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="flex flex-col gap-6 text-center sm:text-left"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-wrap items-center justify-center gap-3 sm:justify-start"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-pink-500/20 bg-pink-500/10 px-4 py-1 text-[11px] uppercase tracking-[0.4em] text-pink-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pink-500" />
            {t.site.name}
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-[11px] uppercase tracking-[0.4em] text-white/60">
            {t.site.tagline}
          </span>
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="mx-auto max-w-3xl text-balance text-[2.25rem] font-semibold leading-tight text-white sm:text-[2.75rem] lg:max-w-4xl lg:text-[3.35rem]"
        >
          {t.hero.title}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="mx-auto max-w-3xl text-pretty text-sm leading-relaxed text-white/70 sm:text-base lg:text-lg"
        >
          {t.hero.subtitle}
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start"
        >
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link
              href="/planner"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-pink-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_14px_35px_rgba(236,72,153,0.35)] transition hover:shadow-[0_20px_45px_rgba(236,72,153,0.45)]"
            >
              {t.hero.cta.plan}
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link
              href="#bandar"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-pink-500/30 px-6 py-3 text-sm font-semibold text-white/85 transition hover:border-pink-500/50 hover:bg-pink-500/10 hover:text-white"
            >
              {t.hero.cta.cities}
            </Link>
          </motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link
              href="/planner"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-white/85 transition hover:border-pink-500/30 hover:bg-pink-500/10"
            >
              {t.hero.cta.demo}
            </Link>
          </motion.div>
        </motion.div>
      </motion.div>

      <motion.dl
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="grid gap-3 sm:grid-cols-3"
      >
        {heroStats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 + i * 0.1 }}
            whileHover={{ scale: 1.02, borderColor: 'rgba(236, 72, 153, 0.3)' }}
            className="surface-card-alt flex flex-col gap-2 border border-white/10 p-5 text-left transition-colors"
          >
            <dt className="text-xs uppercase tracking-[0.35em] text-white/50">{stat.label}</dt>
            <dd className="bg-gradient-to-r from-pink-400 to-pink-500 bg-clip-text text-3xl font-semibold text-transparent sm:text-[2.1rem]">{stat.value}</dd>
            <p className="text-xs text-white/60">{stat.detail}</p>
          </motion.div>
        ))}
      </motion.dl>
    </header>
  )
}
