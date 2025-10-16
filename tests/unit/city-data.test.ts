import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listDatasetCities, loadRoutes, loadSchedules } from '@/lib/data/city-data'
import { fetchStopDepartures } from '@/lib/data/fetchers'

const createdRoots: string[] = []

function createTempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'basmy-city-data-'))
  createdRoots.push(root)
  return root
}

function writeJsonFile(filePath: string, data: unknown = []) {
  fs.writeFileSync(filePath, JSON.stringify(data), 'utf8')
}

function createCity(root: string, slug: string, opts: { routes?: boolean; stops?: boolean } = {}) {
  const dir = path.join(root, slug)
  fs.mkdirSync(dir, { recursive: true })
  if (opts.stops !== false) writeJsonFile(path.join(dir, 'stops.json'))
  if (opts.routes !== false) writeJsonFile(path.join(dir, 'routes.json'))
}

test.afterEach(() => {
  delete process.env.CITY_DATA_DIRS
  while (createdRoots.length) {
    const dir = createdRoots.pop()
    if (dir) {
      fs.rmSync(dir, { recursive: true, force: true })
    }
  }
})

test('listDatasetCities skips directories without both JSON files', async () => {
  const root = createTempRoot()
  process.env.CITY_DATA_DIRS = root

  createCity(root, 'alpha', { routes: false }) // Missing routes.json -> should be skipped
  createCity(root, 'beta') // Complete

  const cities = await listDatasetCities()
  assert.deepEqual(
    cities.map((c) => c.slug),
    ['beta'],
    'Expected only complete city directories to be returned'
  )
})

test('listDatasetCities aggregates multiple configured roots', async () => {
  const rootA = createTempRoot()
  const rootB = createTempRoot()
  process.env.CITY_DATA_DIRS = [rootB, rootA].join(path.delimiter)

  createCity(rootA, 'gamma')
  createCity(rootB, 'alpha')

  const cities = await listDatasetCities()
  assert.deepEqual(
    cities.map((c) => c.slug),
    ['alpha', 'gamma'],
    'Expected cities across all configured roots to be merged and sorted'
  )
})

test('fetchStopDepartures resolves known slug aliases', async () => {
  const result = await fetchStopDepartures('alor-setar', 7101, 3)
  assert.equal(result.source, 'dataset', 'Dataset fallback should be used for slug aliases')
  assert.ok(result.data.length > 0, 'Expected departure data for alias slugs with schedules')
  assert.ok(
    result.data.every((entry) => typeof entry.routeCode === 'string' && entry.routeCode.length > 0),
    'Each departure entry should include a route code'
  )
})

test('loadRoutes merges fallback directories for Kota Setar', async () => {
  const routes = await loadRoutes('kotasetar')
  assert.ok(routes.length >= 7, 'Expected legacy routes to be merged alongside new dataset')
})

test('loadRoutes merges fallback directories for Kuala Terengganu', async () => {
  const routes = await loadRoutes('kualaterengganu')
  assert.ok(routes.length >= 9, 'Expected all Kuala Terengganu routes to be included')
})

test('loadSchedules merges across configured roots', async () => {
  const rootA = createTempRoot()
  const rootB = createTempRoot()
  process.env.CITY_DATA_DIRS = [rootA, rootB].join(path.delimiter)

  const slug = 'schedule-city'

  const scheduleA = [
    {
      route_code: 'A1',
      variants: [
        {
          variant_id: 'weekday',
          day_type: 'Weekday',
          columns: [
            {
              stop_id: '100',
              direction: 'inbound',
              label: 'Terminal',
              times: ['06:00', '07:00'],
            },
          ],
        },
      ],
    },
  ]

  const scheduleB = [
    {
      route_code: 'A1',
      variants: [
        {
          variant_id: 'weekday',
          day_type: 'Weekday',
          columns: [
            {
              stop_id: '100',
              direction: 'inbound',
              label: 'Terminal',
              times: ['07:00', '08:00'],
            },
            {
              stop_id: '200',
              direction: 'inbound',
              label: 'Central',
              times: ['06:10'],
            },
          ],
        },
        {
          variant_id: 'weekend',
          day_type: 'Weekend',
          columns: [
            {
              stop_id: '100',
              direction: 'inbound',
              label: 'Terminal',
              times: ['09:00'],
            },
          ],
        },
      ],
    },
  ]

  const dirA = path.join(rootA, slug)
  const dirB = path.join(rootB, slug)
  fs.mkdirSync(dirA, { recursive: true })
  fs.mkdirSync(dirB, { recursive: true })
  writeJsonFile(path.join(dirA, 'schedules.json'), scheduleA)
  writeJsonFile(path.join(dirB, 'schedules.json'), scheduleB)

  const schedules = await loadSchedules(slug)
  assert.equal(schedules.length, 1, 'Expected schedules to merge into a single record')
  const merged = schedules[0]
  assert.ok(merged.variants, 'Merged schedule should include variants')
  assert.equal(merged.variants?.length, 2, 'Expected both weekday and weekend variants')

  const weekday = merged.variants?.find((variant) => variant.variant_id === 'weekday')
  assert.ok(weekday, 'Weekday variant should exist')
  const terminalColumn = weekday?.columns?.find((column) => column.label === 'Terminal')
  assert.ok(terminalColumn, 'Expected terminal column to exist')
  assert.deepEqual(terminalColumn?.times?.sort(), ['06:00', '07:00', '08:00'], 'Times should be deduplicated and merged')

  const weekend = merged.variants?.find((variant) => variant.variant_id === 'weekend')
  assert.ok(weekend, 'Weekend variant should exist after merge')
})
