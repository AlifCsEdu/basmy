import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listDatasetCities } from '@/lib/data/city-data'

const createdRoots: string[] = []

function createTempRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'basmy-city-data-'))
  createdRoots.push(root)
  return root
}

function writeJsonFile(filePath: string) {
  fs.writeFileSync(filePath, '[]', 'utf8')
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
