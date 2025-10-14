"use client"

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type AdminRouteRecord = {
  id: string
  cityId: number
  cityName: string
  code: string
  name: string
  directionId: number
  directionName: string
  originStop: string
  destinationStop: string
  stopCount: number
  distanceMeters: number | null
  color: string | null
  active: boolean
  updatedAt: string
}

type RouteFormState = {
  cityId: string
  code: string
  name: string
  directionId: string
  directionName: string
  originStop: string
  destinationStop: string
  stopCount: string
  distanceMeters: string
  color: string
  active: boolean
}

type EditRouteState = RouteFormState & { id: string }

type MessageState = {
  type: 'success' | 'error'
  text: string
} | null

export function RoutesManager({ routes, cities }: { routes: AdminRouteRecord[]; cities: { id: number; name: string }[] }) {
  const router = useRouter()
  const [createForm, setCreateForm] = useState<RouteFormState>({
    cityId: cities[0]?.id ? String(cities[0].id) : '',
    code: '',
    name: '',
    directionId: '1',
    directionName: '',
    originStop: '',
    destinationStop: '',
    stopCount: '0',
    distanceMeters: '',
    color: '#3b82f6',
    active: true,
  })
  const [editing, setEditing] = useState<EditRouteState | null>(null)
  const [message, setMessage] = useState<MessageState>(null)
  const [isPending, startTransition] = useTransition()

  const sortedRoutes = useMemo(
    () =>
      [...routes].sort((a, b) =>
        a.cityName.localeCompare(b.cityName) || a.code.localeCompare(b.code) || a.directionId - b.directionId
      ),
    [routes]
  )

  function showMessage(next: MessageState, timeout = 4000) {
    setMessage(next)
    if (next) {
      window.setTimeout(() => setMessage(null), timeout)
    }
  }

  function parseNumber(value: string, fallback: number) {
    const parsed = Number.parseInt(value, 10)
    return Number.isNaN(parsed) ? fallback : parsed
  }

  function parseOptionalNumber(value: string) {
    if (!value.trim()) return undefined
    const parsed = Number.parseInt(value, 10)
    return Number.isNaN(parsed) ? undefined : parsed
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    showMessage(null)

    const payload = {
      cityId: parseNumber(createForm.cityId, 0),
      code: createForm.code.trim(),
      name: createForm.name.trim(),
      directionId: parseNumber(createForm.directionId, 0),
      directionName: createForm.directionName.trim(),
      originStop: createForm.originStop.trim(),
      destinationStop: createForm.destinationStop.trim(),
      stopCount: parseNumber(createForm.stopCount, 0),
      distanceMeters: parseOptionalNumber(createForm.distanceMeters),
      color: createForm.color.trim() || undefined,
      active: createForm.active,
    }

    startTransition(async () => {
      try {
        const response = await fetch('/api/admin/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal menambah laluan')
        }

        setCreateForm({
          cityId: cities[0]?.id ? String(cities[0].id) : '',
          code: '',
          name: '',
          directionId: '1',
          directionName: '',
          originStop: '',
          destinationStop: '',
          stopCount: '0',
          distanceMeters: '',
          color: '#3b82f6',
          active: true,
        })
        showMessage({ type: 'success', text: 'Laluan berjaya ditambah.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat menambah laluan.' })
      }
    })
  }

  function beginEdit(route: AdminRouteRecord) {
    setEditing({
      id: route.id,
      cityId: String(route.cityId),
      code: route.code,
      name: route.name,
      directionId: String(route.directionId),
      directionName: route.directionName,
      originStop: route.originStop,
      destinationStop: route.destinationStop,
      stopCount: String(route.stopCount),
      distanceMeters: route.distanceMeters ? String(route.distanceMeters) : '',
      color: route.color ?? '',
      active: route.active,
    })
    showMessage(null)
  }

  async function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    showMessage(null)

    const payload = {
      cityId: parseNumber(editing.cityId, 0),
      code: editing.code.trim(),
      name: editing.name.trim(),
      directionId: parseNumber(editing.directionId, 0),
      directionName: editing.directionName.trim(),
      originStop: editing.originStop.trim(),
      destinationStop: editing.destinationStop.trim(),
      stopCount: parseNumber(editing.stopCount, 0),
      distanceMeters: parseOptionalNumber(editing.distanceMeters),
      color: editing.color.trim() || undefined,
      active: editing.active,
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/routes/${editing.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal mengemaskini laluan')
        }

        setEditing(null)
        showMessage({ type: 'success', text: 'Laluan dikemaskini.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat mengemaskini laluan.' })
      }
    })
  }

  async function deleteRoute(id: string) {
    if (!confirm('Padam laluan ini?')) return
    showMessage(null)

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/routes/${id}`, {
          method: 'DELETE',
        })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal memadam laluan')
        }

        showMessage({ type: 'success', text: 'Laluan dipadam.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat memadam laluan.' })
      }
    })
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-base font-semibold text-white">Tambah laluan</h2>
        <p className="text-sm text-white/60">Lengkapkan maklumat laluan dan arah perjalanan.</p>
        <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Bandar</label>
            <select
              value={createForm.cityId}
              onChange={(event) => setCreateForm((state) => ({ ...state, cityId: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              required
            >
              <option value="" disabled>
                Pilih bandar
              </option>
              {cities.map((city) => (
                <option key={city.id} value={city.id} className="text-slate-900">
                  {city.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Kod laluan</label>
            <input
              required
              value={createForm.code}
              onChange={(event) => setCreateForm((state) => ({ ...state, code: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2 lg:col-span-1 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Nama laluan</label>
            <input
              required
              value={createForm.name}
              onChange={(event) => setCreateForm((state) => ({ ...state, name: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">ID arah</label>
            <input
              required
              value={createForm.directionId}
              onChange={(event) => setCreateForm((state) => ({ ...state, directionId: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Nama arah</label>
            <input
              required
              value={createForm.directionName}
              onChange={(event) => setCreateForm((state) => ({ ...state, directionName: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Bil. hentian</label>
            <input
              required
              value={createForm.stopCount}
              onChange={(event) => setCreateForm((state) => ({ ...state, stopCount: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>

          <div className="space-y-2 lg:col-span-3 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Hentian asal</label>
            <input
              required
              value={createForm.originStop}
              onChange={(event) => setCreateForm((state) => ({ ...state, originStop: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2 lg:col-span-3 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Hentian destinasi</label>
            <input
              required
              value={createForm.destinationStop}
              onChange={(event) => setCreateForm((state) => ({ ...state, destinationStop: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Jarak (m)</label>
            <input
              value={createForm.distanceMeters}
              onChange={(event) => setCreateForm((state) => ({ ...state, distanceMeters: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="Opsyen"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Kod warna</label>
            <input
              value={createForm.color}
              onChange={(event) => setCreateForm((state) => ({ ...state, color: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="#3b82f6"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-white/70">
            <input
              type="checkbox"
              checked={createForm.active}
              onChange={(event) => setCreateForm((state) => ({ ...state, active: event.target.checked }))}
              className="h-4 w-4 rounded border-white/20 bg-white/10"
            />
            Aktif
          </label>

          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={isPending || !createForm.cityId}
              className="inline-flex items-center rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-900 shadow-lg shadow-blue-500/20 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPending ? 'Memproses...' : 'Tambah laluan'}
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
            <h2 className="text-base font-semibold text-white">Senarai laluan</h2>
            <p className="text-sm text-white/60">{routes.length} laluan direkodkan.</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full text-left text-sm text-white/80">
            <thead className="text-xs uppercase tracking-[0.3em] text-white/40">
              <tr>
                <th className="px-4 py-2">Bandar</th>
                <th className="px-4 py-2">Laluan</th>
                <th className="px-4 py-2">Arah</th>
                <th className="px-4 py-2">Asal → Destinasi</th>
                <th className="px-4 py-2">Kemaskini</th>
                <th className="px-4 py-2 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {sortedRoutes.map((route) => (
                <tr key={route.id} className="border-b border-white/10 last:border-none">
                  <td className="px-4 py-3 text-white">
                    <div className="font-semibold">{route.cityName}</div>
                    <div className="text-xs text-white/50">ID #{route.cityId}</div>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">
                      {route.code} · {route.name}
                    </p>
                    <p className="text-xs text-white/50">{route.stopCount} hentian</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{route.directionName}</p>
                    <p className="text-xs text-white/50">ID {route.directionId}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/60">
                    {route.originStop} → {route.destinationStop}
                  </td>
                  <td className="px-4 py-3 text-xs text-white/50">{route.updatedAt}</td>
                  <td className="px-4 py-3 text-right">
                    {editing?.id === route.id ? (
                      <form onSubmit={submitEdit} className="inline-flex max-w-xl flex-wrap items-center gap-2">
                        <select
                          value={editing.cityId}
                          onChange={(event) => setEditing((state) => (state ? { ...state, cityId: event.target.value } : state))}
                          className="rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white"
                        >
                          {cities.map((city) => (
                            <option key={city.id} value={city.id} className="text-slate-900">
                              {city.name}
                            </option>
                          ))}
                        </select>
                        <input
                          value={editing.code}
                          onChange={(event) => setEditing((state) => (state ? { ...state, code: event.target.value } : state))}
                          className="w-20 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white"
                        />
                        <input
                          value={editing.name}
                          onChange={(event) => setEditing((state) => (state ? { ...state, name: event.target.value } : state))}
                          className="w-36 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white"
                        />
                        <input
                          value={editing.directionId}
                          onChange={(event) => setEditing((state) => (state ? { ...state, directionId: event.target.value } : state))}
                          className="w-16 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white"
                        />
                        <input
                          value={editing.directionName}
                          onChange={(event) => setEditing((state) => (state ? { ...state, directionName: event.target.value } : state))}
                          className="w-32 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white"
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
                        <button type="submit" className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-900">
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
                          onClick={() => beginEdit(route)}
                          className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/70 transition hover:border-white/50 hover:text-white"
                        >
                          Sunting
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteRoute(route.id)}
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
