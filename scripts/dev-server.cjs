#!/usr/bin/env node
/**
 * Helper that wraps `next dev` with a few safety tweaks so it survives constrained sandboxes.
 * - Ensures Next has a writable cache (defaulting XDG_CACHE_HOME to ./.cache).
 * - Forces the Babel transpilation path (avoids downloading SWC binaries when outbound net is blocked).
 * - Disables telemetry noise.
 */
const fs = require('fs')
const path = require('path')
const { spawn } = require('child_process')

const projectRoot = path.resolve(__dirname, '..')
const cacheDir = path.join(projectRoot, '.cache')

fs.mkdirSync(cacheDir, { recursive: true })

process.env.XDG_CACHE_HOME = process.env.XDG_CACHE_HOME || cacheDir
process.env.NEXT_CACHE_DIR = process.env.NEXT_CACHE_DIR || path.join(cacheDir, 'next')
process.env.NEXT_PRIVATE_BUILD_WITH_BABEL = process.env.NEXT_PRIVATE_BUILD_WITH_BABEL || '1'
process.env.NEXT_TELEMETRY_DISABLED = '1'

const nextBin = (() => {
  try {
    return require.resolve('next/dist/bin/next')
  } catch (error) {
    console.error('Unable to resolve Next.js CLI. Did you run `npm install`?')
    console.error(error?.message ?? error)
    process.exit(1)
  }
})()

const args = ['dev', ...process.argv.slice(2)]

const child = spawn(process.execPath, [nextBin, ...args], {
  cwd: projectRoot,
  env: process.env,
  stdio: 'inherit',
})

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal)
  } else {
    process.exit(code ?? 0)
  }
})
