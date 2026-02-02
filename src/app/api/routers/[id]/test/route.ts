import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { mikrotikPool } from '@/lib/mikrotik'

interface RouteParams {
    params: Promise<{ id: string }>
}

// POST /api/routers/[id]/test - Test router connection
export async function POST(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params

        const router = await db.router.findUnique({
            where: { id },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        const result = await mikrotikPool.testConnection({
            host: router.ipAddress,
            port: router.apiPort,
            username: router.username,
            password: router.password,
            useTLS: router.useSSL,
        })

        if (result.success) {
            // Update router status
            await db.router.update({
                where: { id },
                data: {
                    isOnline: true,
                    lastCheck: new Date(),
                    routerVersion: result.version,
                },
            })
        } else {
            await db.router.update({
                where: { id },
                data: {
                    isOnline: false,
                    lastCheck: new Date(),
                },
            })
        }

        return NextResponse.json(result)
    } catch (error) {
        console.error('Error testing router:', error)
        return NextResponse.json(
            { error: 'Failed to test router' },
            { status: 500 }
        )
    }
}
