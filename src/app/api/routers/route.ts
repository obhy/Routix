import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

// GET /api/routers - List all routers
export async function GET() {
    try {
        const routers = await db.router.findMany({
            orderBy: { createdAt: 'desc' },
            include: {
                _count: {
                    select: {
                        customers: true,
                        vouchers: true,
                    },
                },
            },
        })

        // Mask passwords
        const maskedRouters = routers.map((router) => ({
            ...router,
            password: '********',
        }))

        return NextResponse.json(maskedRouters)
    } catch (error) {
        console.error('Error fetching routers:', error)
        return NextResponse.json(
            { error: 'Failed to fetch routers' },
            { status: 500 }
        )
    }
}

// POST /api/routers - Create a new router
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            name,
            ipAddress,
            apiPort = 8728,
            useSSL = false,
            username,
            password,
            hotspotEnabled = true,
            pppoeEnabled = false,
        } = body

        // Validate required fields
        if (!name || !ipAddress || !username || !password) {
            return NextResponse.json(
                { error: 'Missing required fields' },
                { status: 400 }
            )
        }

        // Test connection before saving
        let routerVersion = 'Unknown'

        try {
            const api = new RouterOSAPI.RouterOSAPI({
                host: ipAddress,
                port: apiPort,
                user: username,
                password,
                tls: useSSL ? {} : undefined,
                timeout: 10000,
            })

            await api.connect()

            const resourceResult = await api.write('/system/resource/print')
            if (Array.isArray(resourceResult) && resourceResult[0]) {
                routerVersion = resourceResult[0].version || 'Unknown'
            }

            await api.close()
        } catch (connError) {
            console.error('Connection test failed:', connError)
            return NextResponse.json(
                { error: `Connection failed: ${connError instanceof Error ? connError.message : 'Unknown error'}` },
                { status: 400 }
            )
        }

        // Create router
        const router = await db.router.create({
            data: {
                name,
                ipAddress,
                apiPort,
                useSSL,
                username,
                password,
                hotspotEnabled,
                pppoeEnabled,
                isOnline: true,
                lastCheck: new Date(),
                routerVersion,
            },
        })

        return NextResponse.json({
            ...router,
            password: '********',
        })
    } catch (error) {
        console.error('Error creating router:', error)
        return NextResponse.json(
            { error: 'Failed to create router' },
            { status: 500 }
        )
    }
}
