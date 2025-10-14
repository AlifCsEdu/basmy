import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding mock data...\n')

  const cities = [
    { slug: 'alor-setar', name: 'Alor Setar' },
    { slug: 'kangar', name: 'Kangar' },
    { slug: 'kota-bharu', name: 'Kota Bharu' },
    { slug: 'kuala-terengganu', name: 'Kuala Terengganu' },
    { slug: 'kuching', name: 'Kuching' },
  ]

  for (const city of cities) {
    await prisma.city.upsert({
      where: { slug: city.slug },
      update: {},
      create: city,
    })
  }
  console.log('✓ Created 5 cities')

  const kotaBharuCity = await prisma.city.findUnique({ where: { slug: 'kota-bharu' } })

  const sampleStops = [
    { id: 1001, name: 'Stesen Bas Kota Bharu', lat: 6.1256, lng: 102.2386, code: 'TKA01' },
    { id: 1002, name: 'Pasar Siti Khadijah', lat: 6.1311, lng: 102.2395, code: 'TKA02' },
    { id: 1003, name: 'Hospital Raja Perempuan Zainab II', lat: 6.1156, lng: 102.2542, code: 'TKA03' },
    { id: 1004, name: 'Pengkalan Chepa', lat: 6.1689, lng: 102.2908, code: 'TKA04' },
    { id: 1005, name: 'Universiti Malaysia Kelantan', lat: 6.1421, lng: 102.2897, code: 'TKA05' },
  ]

  if (!kotaBharuCity) {
    throw new Error('Kota Bharu city not found')
  }

  for (const stop of sampleStops) {
    await prisma.stop.upsert({
      where: { id: stop.id },
      update: {},
      create: {
        id: stop.id,
        cityId: kotaBharuCity.id,
        code: stop.code,
        name: stop.name,
        latitude: stop.lat.toString(),
        longitude: stop.lng.toString(),
        location: `POINT(${stop.lng} ${stop.lat})`,
        servingRoutes: ['D10-outbound', 'D10-inbound'],
        facilities: [],
      },
    })
  }
  console.log('✓ Created 5 sample stops in Kota Bharu')

  const sampleRoute = {
    id: 3001,
    cityId: kotaBharuCity.id,
    code: 'D10',
    name: 'D10 KOTA BHARU - PENGKALAN CHEPA',
    directionId: 1,
    directionName: 'outbound',
    originStop: 'STESEN BAS KOTA BHARU',
    destinationStop: 'PENGKALAN CHEPA',
    stopCount: 5,
    distanceMeters: 15000,
    geometry: {
      type: 'LineString',
      coordinates: [
        [102.2386, 6.1256],
        [102.2395, 6.1311],
        [102.2542, 6.1156],
        [102.2908, 6.1689],
      ],
    },
  }

  await prisma.route.upsert({
    where: { id: sampleRoute.id },
    update: {},
    create: sampleRoute,
  })
  console.log('✓ Created 1 sample route')

  for (let i = 0; i < sampleStops.length; i++) {
    await prisma.routeStop.upsert({
      where: { routeId_sequence: { routeId: 3001, sequence: i + 1 } },
      update: {},
      create: {
        routeId: 3001,
        stopId: sampleStops[i].id,
        sequence: i + 1,
        travelTimeToNext: i < sampleStops.length - 1 ? 5 : null,
      },
    })
  }
  console.log('✓ Created route stops')

  const times = ['07:00', '09:00', '11:00', '13:00', '15:00', '17:00', '19:00']

  for (const time of times) {
    await prisma.schedule.upsert({
      where: {
        cityId_routeCode_directionName_departureTime: {
          cityId: kotaBharuCity.id,
          routeCode: 'D10',
          directionName: 'outbound',
          departureTime: time,
        },
      },
      update: {},
      create: {
        cityId: kotaBharuCity.id,
        routeCode: 'D10',
        routeName: 'D10 KOTA BHARU - PENGKALAN CHEPA',
        dayDescription: 'ISNIN - AHAD',
        directionName: 'outbound',
        departureTime: time,
        allTimes: times.join(','),
      },
    })
  }
  console.log('✓ Created sample schedules')

  const hashedPassword = await bcrypt.hash('admin123', 10)

  await prisma.user.upsert({
    where: { email: 'admin@basmy.com' },
    update: {},
    create: {
      email: 'admin@basmy.com',
      password: hashedPassword,
      name: 'Admin User',
      role: 'admin',
    },
  })
  console.log('✓ Created admin user (email: admin@basmy.com, password: admin123)')

  console.log('\n✅ Mock data seeding complete!')
  console.log('Note: This is test data. Import real CSV data later using import-data script.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
