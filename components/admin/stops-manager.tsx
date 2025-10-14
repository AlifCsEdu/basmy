"use client"

import { FormEvent, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export type AdminStopRecord = {
  id: number
  cityId: number
  cityName: string
  code: string | null
  name: string
  latitude: number
  longitude: number
  location: string | null
  servingRoutes: string[]
  facilities: string[]
  active: boolean
  updatedAt: string
}

type StopFormState = {
  id: string
  cityId: string
  code: string
  name: string
  latitude: string
  longitude: string
  location: string
  servingRoutes: string
  facilities: string
  active: boolean
}

type EditStopState = StopFormState & { idNumber: number }

type MessageState = {
  type: 'success' | 'error'
  text: string
} | null

const parseList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)

const formatDate = (value: string) =>
  new Date(value).toLocaleString('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

export function StopsManager({
  stops,
  cities,
}: {
  stops: AdminStopRecord[]
  cities: { id: number; name: string }[]
}) {
  const router = useRouter()
  const defaultCityId = cities[0]?.id ? String(cities[0].id) : ''
  const [createForm, setCreateForm] = useState<StopFormState>({
    id: '',
    cityId: defaultCityId,
    code: '',
    name: '',
    latitude: '',
    longitude: '',
    location: '',
    servingRoutes: '',
    facilities: '',
    active: true,
  })
  const [editing, setEditing] = useState<EditStopState | null>(null)
  const [message, setMessage] = useState<MessageState>(null)
  const [isPending, startTransition] = useTransition()

  const sortedStops = useMemo(
    () =>
      [...stops].sort((a, b) => {
        const cityCompare = a.cityName.localeCompare(b.cityName)
        if (cityCompare !== 0) return cityCompare
        return a.name.localeCompare(b.name)
      }),
    [stops]
  )

  function showMessage(next: MessageState, timeout = 3500) {
    setMessage(next)
    if (next) {
      window.setTimeout(() => setMessage(null), timeout)
    }
  }

  function resetCreateForm() {
    setCreateForm({
      id: '',
      cityId: defaultCityId,
      code: '',
      name: '',
      latitude: '',
      longitude: '',
      location: '',
      servingRoutes: '',
      facilities: '',
      active: true,
    })
  }

  function parseNumber(value: string) {
    const parsed = Number.parseFloat(value)
    return Number.isFinite(parsed) ? parsed : NaN
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    showMessage(null)

    const id = Number.parseInt(createForm.id, 10)
    const cityId = Number.parseInt(createForm.cityId, 10)
    const latitude = parseNumber(createForm.latitude)
    const longitude = parseNumber(createForm.longitude)

    if ([id, cityId, latitude, longitude].some((value) => Number.isNaN(value))) {
      showMessage({ type: 'error', text: 'Pastikan ID, bandar, latitud dan longitud sah.' })
      return
    }

    const payload = {
      id,
      cityId,
      code: createForm.code.trim() || undefined,
      name: createForm.name.trim(),
      latitude,
      longitude,
      location: createForm.location.trim() || undefined,
      servingRoutes: parseList(createForm.servingRoutes),
      facilities: parseList(createForm.facilities),
      active: createForm.active,
    }

    startTransition(async () => {
      try {
        const response = await fetch('/api/admin/stops', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal menambah hentian')
        }

        resetCreateForm()
        showMessage({ type: 'success', text: 'Hentian berjaya ditambah.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat menambah hentian.' })
      }
    })
  }

  function beginEdit(stop: AdminStopRecord) {
    setEditing({
      idNumber: stop.id,
      id: String(stop.id),
      cityId: String(stop.cityId),
      code: stop.code ?? '',
      name: stop.name,
      latitude: String(stop.latitude),
      longitude: String(stop.longitude),
      location: String(stop.location ?? ''),
      servingRoutes: stop.servingRoutes.join(', '),
      facilities: stop.facilities.join(', '),
      active: stop.active,
    })
    showMessage(null)
  }

  function cancelEdit() {
    setEditing(null)
  }

  async function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    showMessage(null)

    const cityId = Number.parseInt(editing.cityId, 10)
    const latitude = parseNumber(editing.latitude)
    const longitude = parseNumber(editing.longitude)

    if ([cityId, latitude, longitude].some((value) => Number.isNaN(value))) {
      showMessage({ type: 'error', text: 'Nilai bandar, latitud atau longitud tidak sah.' })
      return
    }

    const payload = {
      cityId,
      code: editing.code.trim() || undefined,
      name: editing.name.trim(),
      latitude,
      longitude,
      location: editing.location.trim() || undefined,
      servingRoutes: parseList(editing.servingRoutes),
      facilities: parseList(editing.facilities),
      active: editing.active,
    }

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/stops/${editing.idNumber}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal mengemaskini hentian')
        }

        setEditing(null)
        showMessage({ type: 'success', text: 'Hentian dikemaskini.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat mengemaskini hentian.' })
      }
    })
  }

  async function deleteStop(id: number) {
    if (!confirm('Padam hentian ini? Tindakan tidak boleh diundur.')) return
    showMessage(null)

    startTransition(async () => {
      try {
        const response = await fetch(`/api/admin/stops/${id}`, { method: 'DELETE' })
        const json = await response.json()
        if (!response.ok || !json?.success) {
          throw new Error(json?.error ?? 'Gagal memadam hentian')
        }

        showMessage({ type: 'success', text: 'Hentian dipadam.' })
        router.refresh()
      } catch (error: any) {
        showMessage({ type: 'error', text: error?.message ?? 'Tidak dapat memadam hentian.' })
      }
    })
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <h2 className="text-base font-semibold text-white">Tambah hentian</h2>
        <p className="text-sm text-white/60">Tetapkan ID unik, koordinat dan butiran tambahan.</p>
        <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">ID Hentian</label>
            <input
              required
              value={createForm.id}
              onChange={(event) => setCreateForm((state) => ({ ...state, id: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Bandar</label>
            <select
              required
              value={createForm.cityId}
              onChange={(event) => setCreateForm((state) => ({ ...state, cityId: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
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
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Kod</label>
            <input
              value={createForm.code}
              onChange={(event) => setCreateForm((state) => ({ ...state, code: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="Opsyen"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Nama hentian</label>
            <input
              required
              value={createForm.name}
              onChange={(event) => setCreateForm((state) => ({ ...state, name: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Latitud</label>
            <input
              required
              value={createForm.latitude}
              onChange={(event) => setCreateForm((state) => ({ ...state, latitude: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Longitud</label>
            <input
              required
              value={createForm.longitude}
              onChange={(event) => setCreateForm((state) => ({ ...state, longitude: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
            />
          </div>
          <div className="space-y-2 lg:col-span-3 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Lokasi WKT (opsyen)</label>
            <input
              value={createForm.location}
              onChange={(event) => setCreateForm((state) => ({ ...state, location: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="POINT(lon lat)"
            />
          </div>
          <div className="space-y-2 lg:col-span-3 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Laluan berkhidmat</label>
            <input
              value={createForm.servingRoutes}
              onChange={(event) => setCreateForm((state) => ({ ...state, servingRoutes: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="Pisahkan dengan koma"
            />
          </div>
          <div className="space-y-2 lg:col-span-3 sm:col-span-2">
            <label className="text-xs uppercase tracking-[0.3em] text-white/50">Kemudahan</label>
            <input
              value={createForm.facilities}
              onChange={(event) => setCreateForm((state) => ({ ...state, facilities: event.target.value }))}
              className="w-full rounded-xl border border-white/10 bg-white/10 px-3 py-2 text-sm text-white focus:border-white/40 focus:outline-none"
              placeholder="Pisahkan dengan koma"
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
              {isPending ? 'Memproses...' : 'Tambah hentian'}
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
            <h2 className="text-base font-semibold text-white">Senarai hentian</h2>
            <p className="text-sm text-white/60">{stops.length} hentian direkodkan.</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full text-left text-sm text-white/80">
            <thead className="text-xs uppercase tracking-[0.3em] text-white/40">
              <tr>
                <th className="px-4 py-2">Hentian</th>
                <th className="px-4 py-2">Bandar</th>
                <th className="px-4 py-2">Laluan / Kemudahan</th>
                <th className="px-4 py-2">Kemaskini</th>
                <th className="px-4 py-2 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {sortedStops.map((stop) => (
                <tr key={stop.id} className="border-b border-white/10 last:border-none">
                  <td className="px-4 py-3 text-white">
                    <div className="font-semibold">{stop.name}</div>
                    <div className="text-xs text-white/50">ID #{stop.id}</div>
                    {stop.code ? <div className="text-xs text-white/50">Kod: {stop.code}</div> : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-white/60">
                    <div className="font-semibold text-white/80">{stop.cityName}</div>
                    <div>
                      {stop.latitude.toFixed(5)}, {stop.longitude.toFixed(5)}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/60">
                    <div>
                      Laluan:{' '}
                      {stop.servingRoutes.length ? stop.servingRoutes.join(', ') : <span className="text-white/40">Tiada</span>}
                    </div>
                    <div>
                      Kemudahan:{' '}
                      {stop.facilities.length ? stop.facilities.join(', ') : <span className="text-white/40">Tiada</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-white/50">{formatDate(stop.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {editing?.idNumber === stop.id ? (
                      <form onSubmit={submitEdit} className="inline-flex max-w-xl flex-wrap items-center gap-2">
                        <select
                          value={editing.cityId}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, cityId: event.target.value } : state))
                          }
                          className="rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        >
                          {cities.map((city) => (
                            <option key={city.id} value={city.id} className="text-slate-900">
                              {city.name}
                            </option>
                          ))}
                        </select>
                        <input
                          value={editing.name}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, name: event.target.value } : state))
                          }
                          className="w-32 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        />
                        <input
                          value={editing.code}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, code: event.target.value } : state))
                          }
                          className="w-20 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                          placeholder="Kod"
                        />
                        <input
                          value={editing.latitude}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, latitude: event.target.value } : state))
                          }
                          className="w-24 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        />
                        <input
                          value={editing.longitude}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, longitude: event.target.value } : state))
                          }
                          className="w-24 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                        />
                        <input
                          value={editing.location}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, location: event.target.value } : state))
                          }
                          className="w-36 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                          placeholder="Lokasi WKT"
                        />
                        <input
                          value={editing.servingRoutes}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, servingRoutes: event.target.value } : state))
                          }
                          className="w-36 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                          placeholder="Laluan"
                        />
                        <input
                          value={editing.facilities}
                          onChange={(event) =>
                            setEditing((state) => (state ? { ...state, facilities: event.target.value } : state))
                          }
                          className="w-36 rounded border border-white/20 bg-white/10 px-2 py-1 text-xs text-white focus:border-white/40 focus:outline-none"
                          placeholder="Kemudahan"
                        />
                        <label className="flex items-center gap-1 text-xs text-white/70">
                          <input
                            type="checkbox"
                            checked={editing.active}
                            onChange={(event) =>
                              setEditing((state) => (state ? { ...state, active: event.target.checked } : state))
                            }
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
                          onClick={cancelEdit}
                          className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/70 transition hover:border-white/50 hover:text-white"
                        >
                          Batal
                        </button>
                      </form>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => beginEdit(stop)}
                          className="rounded-full border border-white/30 px-3 py-1 text-xs text-white/70 transition hover:border-white/50 hover:text-white"
                        >
                          Sunting
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStop(stop.id)}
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
