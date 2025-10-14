"use client"

import { useRouter } from 'next/navigation'
import { useState, FormEvent } from 'react'

export function AdminLoginForm() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (!email || !password) {
      setError('Sila isi emel dan kata laluan admin.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      })

      const json = await response.json()
      if (!response.ok || !json?.success) {
        throw new Error(json?.error ?? 'Gagal log masuk')
      }

      router.replace('/admin')
      router.refresh()
    } catch (err: any) {
      setError(err?.message ?? 'Gagal log masuk. Sila cuba semula.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <div className="grid gap-2">
        <label className="text-xs uppercase tracking-[0.3em] text-white/50" htmlFor="email">
          Emel admin
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </div>
      <div className="grid gap-2">
        <label className="text-xs uppercase tracking-[0.3em] text-white/50" htmlFor="password">
          Kata laluan
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          className="rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
      <button
        type="submit"
        disabled={loading}
        className="inline-flex items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-blue-500/20 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? 'Memproses...' : 'Log masuk'}
      </button>
    </form>
  )
}
