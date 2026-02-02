import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

// Helper to parse memory values from MikroTik (handles bytes or MiB/KiB format)
function parseMemory(value: string | number | undefined): number {
    if (!value) return 0
    if (typeof value === 'number') return value

    // Remove any non-numeric characters except '.'
    const numStr = value.replace(/[^\d.]/g, '')
    const num = parseFloat(numStr)

    // Check for units
    if (value.includes('GiB') || value.includes('GB')) return num * 1024 * 1024 * 1024
    if (value.includes('MiB') || value.includes('MB')) return num * 1024 * 1024
    if (value.includes('KiB') || value.includes('KB')) return num * 1024

    return num
}

// POST /api/routers/[id]/status - Refresh router status
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params

        // Get router from database
        const router = await db.router.findUnique({
            where: { id },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        // Try to connect and get status
        let isOnline = false
        let cpuUsage: number | null = null
        let memoryUsage: number | null = null
        let uptime: string | null = null
        let routerVersion: string | null = router.routerVersion
        let boardName: string | null = null
        let architecture: string | null = null

        try {
            const api = new RouterOSAPI.RouterOSAPI({
                host: router.ipAddress,
                port: router.apiPort,
                user: router.username,
                password: router.password,
                tls: router.useSSL ? {} : undefined,
                timeout: 10000,
            })

            await api.connect()
            isOnline = true

            // Get system resource
            const resourceResult = await api.write('/system/resource/print')
            console.log('[MikroTik Status] Resource result:', JSON.stringify(resourceResult))

            if (Array.isArray(resourceResult) && resourceResult[0]) {
                const resource = resourceResult[0]

                // CPU load - can be "2%" or just "2"
                const cpuStr = resource['cpu-load']?.toString().replace('%', '') || '0'
                cpuUsage = parseInt(cpuStr) || 0

                // Memory - handle both byte values and MiB/GiB strings
                const freeMemory = parseMemory(resource['free-memory'])
                const totalMemory = parseMemory(resource['total-memory'])

                console.log('[MikroTik Status] Free:', freeMemory, 'Total:', totalMemory)

                if (totalMemory > 0) {
                    memoryUsage = Math.round(((totalMemory - freeMemory) / totalMemory) * 100)
                }

                uptime = resource.uptime || null
                routerVersion = resource.version || null
                boardName = resource['board-name'] || null
                architecture = resource['architecture-name'] || null
            }

            await api.close()
        } catch (error) {
            console.error('Failed to connect to router:', error)
            isOnline = false
        }

        // Update router in database
        const updatedRouter = await db.router.update({
            where: { id },
            data: {
                isOnline,
                cpuUsage,
                memoryUsage,
                uptime,
                routerVersion,
                lastCheck: new Date(),
            },
        })

        console.log('[MikroTik Status] Updated:', { cpuUsage, memoryUsage, uptime })

        return NextResponse.json({
            id: updatedRouter.id,
            isOnline: updatedRouter.isOnline,
            cpuUsage: updatedRouter.cpuUsage,
            memoryUsage: updatedRouter.memoryUsage,
            uptime: updatedRouter.uptime,
            routerVersion: updatedRouter.routerVersion,
            lastCheck: updatedRouter.lastCheck,
            boardName,
            architecture,
        })
    } catch (error) {
        console.error('Error refreshing router status:', error)
        return NextResponse.json(
            { error: 'Failed to refresh router status' },
            { status: 500 }
        )
    }
}
