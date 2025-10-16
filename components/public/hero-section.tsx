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
    <header className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-950 to-slate-900">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-[10%] top-[-20%] h-[36rem] w-[36rem] rounded-full bg-pink-500/15 blur-[180px]" />
        <div className="absolute right-[-15%] top-[25%] h-[32rem] w-[32rem] rounded-full bg-sky-500/10 blur-[180px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(236,72,153,0.15),transparent_60%)]" />
      </div>

      <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-6xl flex-col gap-16 px-4 py-16 sm:px-6 lg:flex-row lg:items-center lg:gap-20 lg:px-10 lg:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-1 flex-col items-center gap-8 text-center lg:items-start lg:text-left"
        >
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.4em] text-white/70 lg:justify-start">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pink-500" />
              {t.site.name}
            </span>
            <span className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1 text-white/60 sm:inline-flex">
              {t.site.tagline}
            </span>
          </div>

          <div className="space-y-6">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.6 }}
              className="text-balance text-[2.5rem] font-semibold leading-tight text-white sm:text-[3rem] lg:text-[3.6rem]"
            >
              {t.hero.title}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.5 }}
              className="max-w-xl text-pretty text-base text-white/70 sm:text-lg"
            >
              {t.hero.subtitle}
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="flex flex-col items-center gap-3 sm:flex-row lg:items-start"
          >
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 via-pink-600 to-rose-500 px-6 py-3 text-sm font-semibold text-white shadow-[0_16px_45px_rgba(236,72,153,0.45)] transition hover:shadow-[0_20px_55px_rgba(236,72,153,0.55)]"
            >
              {t.hero.cta.plan}
            </Link>
            <Link
              href="#bandar"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-white/80 transition hover:border-white/35 hover:text-white"
            >
              {t.hero.cta.cities}
            </Link>
            <Link
              href="/planner"
              className="inline-flex items-center gap-2 rounded-full border border-white/5 bg-transparent px-6 py-3 text-sm font-semibold text-white/70 transition hover:border-pink-400/60 hover:bg-pink-500/10 hover:text-white"
            >
              {t.hero.cta.demo}
            </Link>
          </motion.div>

          <motion.dl
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="grid w-full gap-4 sm:grid-cols-3"
          >
            {heroStats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + index * 0.1 }}
                className="rounded-3xl border border-white/10 bg-white/8 px-5 py-6 text-left shadow-[0_20px_45px_rgba(15,23,42,0.35)] backdrop-blur"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.35em] text-white/55">{stat.label}</dt>
                <dd className="mt-3 text-3xl font-semibold text-white sm:text-[2.3rem]">{stat.value}</dd>
                <p className="mt-2 text-xs text-white/60">{stat.detail}</p>
              </motion.div>
            ))}
          </motion.dl>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="relative flex flex-1 items-center justify-center"
        >
          <div className="absolute -top-12 right-10 hidden h-24 w-24 rounded-full bg-pink-500/20 blur-2xl lg:block" />
          <div className="absolute -bottom-10 left-0 hidden h-32 w-32 rounded-full bg-sky-500/20 blur-3xl lg:block" />

          <div className="relative w-full max-w-lg rounded-[2.5rem] border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-950/95 to-slate-900 backdrop-blur-xl shadow-[0_40px_80px_rgba(15,23,42,0.55)]">
            <div className="border-b border-white/10 px-8 py-6">
              <p className="text-xs font-semibold uppercase tracking-[0.4em] text-white/55">Demo Perjalanan</p>
              <h3 className="mt-2 text-lg font-semibold text-white">KB01 · Bandar Kota Bharu → TESCO</h3>
              <p className="mt-1 text-sm text-white/60">Frekuensi setiap 12 min · Anggaran masa 28 min</p>
            </div>
            <div className="px-8 py-6">
              <div className="flex items-center gap-3 text-sm text-white/80">
                <span className="inline-flex h-2 w-2 rounded-full bg-green-400" />
                <span>Terminal Kota Bharu</span>
                <span className="text-white/40">·</span>
                <span>08:15</span>
              </div>
              <div className="my-4 h-32 rounded-2xl border border-white/10 bg-slate-900/70">
                {/* placeholder for abstract map */}
                <div className="relative h-full w-full overflow-hidden rounded-2xl">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(236,72,153,0.35),transparent_60%),radial-gradient(circle_at_80%_70%,rgba(59,130,246,0.35),transparent_60%)]" />
                  <div className="absolute inset-4 rounded-2xl border border-white/10" />
                  <div className="absolute left-1/4 top-1/3 h-2 w-2 rounded-full bg-white" />
                  <div className="absolute right-1/4 bottom-1/3 h-2 w-2 rounded-full bg-white" />
                  <div className="absolute left-1/4 top-1/3 h-[45%] w-px -translate-x-1/2 bg-gradient-to-b from-white to-transparent" />
                  <div className="absolute left-1/4 top-1/3 w-[50%] border-b border-dashed border-white/30" />
                </div>
              </div>
              <div className="flex items-center gap-3 text-sm text-white/80">
                <span className="inline-flex h-2 w-2 rounded-full bg-rose-400" />
                <span>TESCO Kota Bharu</span>
                <span className="text-white/40">·</span>
                <span>08:43</span>
              </div>
              <div className="mt-6 flex items-center justify-between text-xs text-white/50">
                <span>10 hentian · 6.2 km</span>
                <Link href="/planner" className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-white/70 transition hover:border-white/30 hover:text-white">
                  Mulakan Perancangan →
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </header>
  )
}
