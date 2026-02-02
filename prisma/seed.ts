import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
    console.log('🌱 Seeding database...')

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 10)

    const admin = await prisma.user.upsert({
        where: { email: 'admin@routix.local' },
        update: {},
        create: {
            email: 'admin@routix.local',
            password: hashedPassword,
            name: 'Administrator',
            role: 'ADMIN',
        },
    })
    console.log('✅ Created admin user:', admin.email)

    // Create demo router (optional - requires actual MikroTik connection)
    const demoRouter = await prisma.router.upsert({
        where: { id: 'demo-router' },
        update: {},
        create: {
            id: 'demo-router',
            name: 'Demo Router',
            ipAddress: '192.168.88.1',
            apiPort: 8728,
            username: 'admin',
            password: 'demo-password',
            hotspotEnabled: true,
            pppoeEnabled: true,
            isOnline: false,
        },
    })
    console.log('✅ Created demo router:', demoRouter.name)

    // Create demo profiles
    const hotspotProfile = await prisma.profile.upsert({
        where: {
            routerId_name_type: {
                routerId: demoRouter.id,
                name: '10Mbps-30Days',
                type: 'HOTSPOT',
            },
        },
        update: {},
        create: {
            routerId: demoRouter.id,
            name: '10Mbps-30Days',
            type: 'HOTSPOT',
            rateLimit: '10M/10M',
            sessionTimeout: '30d',
            price: 100000,
            validity: 30,
        },
    })
    console.log('✅ Created hotspot profile:', hotspotProfile.name)

    const pppoeProfile = await prisma.profile.upsert({
        where: {
            routerId_name_type: {
                routerId: demoRouter.id,
                name: '20Mbps-Monthly',
                type: 'PPPOE',
            },
        },
        update: {},
        create: {
            routerId: demoRouter.id,
            name: '20Mbps-Monthly',
            type: 'PPPOE',
            rateLimit: '20M/20M',
            price: 200000,
            validity: 30,
        },
    })
    console.log('✅ Created PPPoE profile:', pppoeProfile.name)

    // Create default settings
    const settings = [
        { key: 'app_name', value: 'ROUTIX', isSecret: false },
        { key: 'currency', value: 'IDR', isSecret: false },
        { key: 'timezone', value: 'Asia/Jakarta', isSecret: false },
        { key: 'auto_isolate', value: 'true', isSecret: false },
        { key: 'isolation_grace_days', value: '3', isSecret: false },
    ]

    for (const setting of settings) {
        await prisma.setting.upsert({
            where: { key: setting.key },
            update: {},
            create: setting,
        })
    }
    console.log('✅ Created default settings')

    console.log('🎉 Seeding completed!')
}

main()
    .catch((e) => {
        console.error('❌ Seeding failed:', e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
