"use client"

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type AdminCity = {
  id: number
  slug: string
  name: string
  active: boolean
  createdAt: string
  updatedAt: string
}

type FormState = {
  slug: string
  name: string
  active: boolean
}

type EditFormState = FormState & { id: number }

type MessageState = {
  type: 'success' | 'error'
  text: string
} | null

export function CitiesManager({ cities }: { cities: AdminCity[] }) {
  const router = useRouter()
  const [form, setForm] = useState<FormState>({ slug: '', name: '', active: true })
  const [message, setMessage] = useState<MessageState>(null)
  const [editing, setEditing] = useState<EditFormState | null>(null)
  const [isPending, startTransition] = useTransition()

  const sortedCities = useMemo(
    () =>
      [...cities].sort((a, b) => a.name.localeCompare(b.name)).map((city) => ({
        ...city,
        createdAt: new Date(city.createdAt).toLocaleString('ms-MY'),
        updatedAt: new Date(city.updatedAt).toLocaleString('ms-MY'),
      })),
    [cities]
  )

  function resetMessage(delay = 4000) {
    if (!message) return
    window.setTimeout(() => setMessage(null), delay)
  }

  async function createCity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(null)

    startTransition(async () => {
      try {
        const response = await fetch('/api/admin/cities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form),
        })

        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal menambah bandar')
        }

        setForm({ slug: '', name: '', active: true })
        setMessage({ type: 'success', text: 'Bandar berjaya ditambah.' })
        router.refresh()
      } catch (error: any) {
        setMessage({ type: 'error', text: error?.message ?? 'Tidak dapat menambah bandar.' })
      } finally {
        resetMessage()
      }
    })
  }

  function startEdit(city: AdminCity) {
    setEditing({ id: city.id, slug: city.slug, name: city.name, active: city.active })
    setMessage(null)
  }

  async function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return

    setMessage(null)

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/cities/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug: editing.slug, name: editing.name, active: editing.active }),
        })

        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal mengemaskini bandar')
        }

        setEditing(null)
        setMessage({ type: 'success', text: 'Bandar dikemaskini.' })
        router.refresh()
      } catch (error: any) {
        setMessage({ type: 'error', text: error?.message ?? 'Tidak dapat mengemaskini bandar.' })
      } finally {
        resetMessage()
      }
    })
  }

  async function deleteCity(id: number) {
    if (!confirm('Padam bandar ini? Tindakan tidak boleh diundur.')) return
    setMessage(null)

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/cities/${id}`, {
          method: 'DELETE',
        })

        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal memadam bandar')
        }

        setMessage({ type: 'success', text: 'Bandar dipadam.' })
        router.refresh()
      } catch (error: any) {
        setMessage({ type: 'error', text: error?.message ?? 'Tidak dapat memadam bandar.' })
      } finally {
        resetMessage()
      }
    })
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-base font-semibold text-white">Tambah bandar</h2>
        <p className="text-sm text-white/60">Masukkan slug unik dan nama paparan untuk bandar baharu.</p>
        <form onSubmit={createCity} className="mt-4 grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Slug</label>
            <input
              required
              value={form.slug}
              onChange={(event) => setForm((state) => ({ ...state, slug: event.target.value }))}
              placeholder="contoh: kota-bharu"
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Nama bandar</label>
            <input
              required
              value={form.name}
              onChange={(event) => setForm((state) => ({ ...state, name: event.target.value }))}
              placeholder="Nama paparan"
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-3 text-sm text-white/80">
            <input
              id="create-city-active"
              type="checkbox"
              checked={form.active}
              onChange={(event) => setForm((state) => ({ ...state, active: event.target.checked }))}
              className="h-4 w-4 rounded border-white/20 bg-white/10"
            />
            <label htmlFor="create-city-active">Aktifkan bandar ini</label>
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? 'Memproses...' : 'Tambah bandar'}
            </button>
          </div>
        </form>
      </section>

      {message ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
              : 'border-red-500/30 bg-red-500/10 text-red-100'
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Senarai bandar</h2>
            <p className="text-sm text-white/60">{cities.length} bandar tersenarai.</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full text-left text-sm text-white/80">
            <thead className="text-xs uppercase tracking-[0.3em] text-white/40">
              <tr>
                <th className="px-4 py-2">Nama</th>
                <th className="px-4 py-2">Slug</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Kemaskini</th>
                <th className="px-4 py-2 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {sortedCities.map((city) => (
                <tr key={city.id} className="border-b border-white/10 last:border-none">
                  <td className="px-4 py-3 text-white">
                    <div className="font-semibold">{city.name}</div>
                    <div className="text-xs text-white/50">ID #{city.id}</div>
                  </td>
                  <td className="px-4 py-3">
                    <code className="rounded bg-black/30 px-2 py-1 text-xs text-white/70">{city.slug}</code>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        city.active ? 'bg-emerald-500/15 text-emerald-200' : 'bg-red-500/15 text-red-200'
                      }`}
                    >
                      {city.active ? 'Aktif' : 'Digantung'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/60">{city.updatedAt}</td>
                  <td className="px-4 py-3 text-right">
                    {editing?.id === city.id ? (
                      <form onSubmit={submitEdit} className="inline-flex items-center gap-2">
                        <input
                          value={editing.name}
                          onChange={(event) => setEditing((state) => (state ? { ...state, name: event.target.value } : state))}
                          className="w-40 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        />
                        <input
                          value={editing.slug}
                          onChange={(event) => setEditing((state) => (state ? { ...state, slug: event.target.value } : state))}
                          className="w-32 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        />
                        <label className="flex items-center gap-1 text-xs text-white/70">
                          <input
                            type="checkbox"
                            checked={editing.active}
                            onChange={(event) => setEditing((state) => (state ? { ...state, active: event.target.checked } : state))}
                            className="h-3.5 w-3.5 rounded border-white/20 bg-white/10"
                          />
                          Aktif
                        </label>
                        <button
                          type="submit"
                          className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-900 hover:bg-blue-50"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditing(null)}
                          className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/70 hover:border-white/50 hover:text-white"
                        >
                          Batal
                        </button>
                      </form>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(city)}
                          className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/70 transition hover:border-white/50 hover:text-white"
                        >
                          Sunting
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCity(city.id)}
                          className="rounded-full border border-red-400/40 px-3 py-1 text-xs text-red-200 transition hover:border-red-200 hover:text-red-100"
                        >
                          Padam
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
