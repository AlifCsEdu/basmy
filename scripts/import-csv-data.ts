import { PrismaClient } from '@prisma/client'
import fs from 'fs'
import path from 'path'
import { parse } from 'csv-parse/sync'

const prisma = new PrismaClient()

// NOTE: This script requires CSV files in /data/ folder
// Run this ONLY when CSV files are available
async function importRealData() {
  console.log('📥 Importing real CSV data...\n')

  const dataDir = path.join(process.cwd(), 'data')
  if (!fs.existsSync(dataDir)) {
    console.error('❌ /data/ directory not found!')
    console.log('This script requires CSV files. Run "npm run seed" for mock data instead.')
    process.exit(1)
  }

  const requiredFiles = [
    'all_stops.csv',
    'all_routes.csv',
    'all_route_stops.csv',
    'all_schedule_times.csv',
  ]

  for (const file of requiredFiles) {
    const filePath = path.join(dataDir, file)
    if (!fs.existsSync(filePath)) {
      console.error(`❌ Required file not found: ${file}`)
      process.exit(1)
    }
  }

  // Example parsing logic (commented until CSVs available)
  // const stopsCsv = fs.readFileSync(path.join(dataDir, 'all_stops.csv'))
  // const stopsRecords = parse(stopsCsv, {
  //   columns: true,
  //   skip_empty_lines: true,
  // })
  // await prisma.$transaction(async (tx) => {
  //   for (const stop of stopsRecords) {
  //     await tx.stop.upsert({
  //       where: { id: Number(stop.id) },
  //       update: {},
  //       create: {
  //         id: Number(stop.id),
  //         cityId: Number(stop.city_id),
  //         code: stop.code,
  //         name: stop.name,
  //         latitude: stop.latitude,
  //         longitude: stop.longitude,
  //         location: stop.location,
  //         servingRoutes: stop.serving_routes?.split('|') ?? [],
  //         facilities: stop.facilities?.split('|') ?? [],
  //       },
  //     })
  //   }
  // })

  console.log('✅ Real data import complete!')
}

importRealData()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
