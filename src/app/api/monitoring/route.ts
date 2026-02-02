import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

// GET /api/monitoring
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')

    try {
        // If specific router requested
        if (routerId && routerId !== 'all') {
            const router = await db.router.findUnique({ where: { id: routerId } })
            if (!router) return NextResponse.json({ error: 'Router not found' }, { status: 404 })

            const api = new RouterOSAPI.RouterOSAPI({
                host: router.ipAddress,
                port: router.apiPort,
                user: router.username,
                password: router.password,
                tls: router.useSSL ? {} : undefined,
                timeout: 10000,
            })

            await api.connect()

            // Get system resources
            const resourceData = await api.write('/system/resource/print')
            const resource = resourceData[0] || {}

            // Get interface traffic
            const interfaces = await api.write('/interface/print')

            // Get active hotspot users
            const hotspotActive = await api.write('/ip/hotspot/active/print')

            // Get active PPPoE sessions
            const pppoeActive = await api.write('/ppp/active/print')

            // Get system health (if available)
            let health: Record<string, string> = {}
            try {
                const healthData = await api.write('/system/health/print')
                health = healthData[0] || {}
            } catch {
                // Health not available on all devices
            }

            // Get log entries (last 10)
            const logs = await api.write('/log/print', ['?topics~error', '=.proplist=time,topics,message'])

            await api.close()

            // Calculate interface stats
            const interfaceStats = interfaces.slice(0, 5).map((iface: Record<string, string>) => ({
                name: iface.name,
                type: iface.type,
                running: iface.running === 'true',
                disabled: iface.disabled === 'true',
                txBytes: parseInt(iface['tx-byte'] || '0'),
                rxBytes: parseInt(iface['rx-byte'] || '0'),
                txPackets: parseInt(iface['tx-packet'] || '0'),
                rxPackets: parseInt(iface['rx-packet'] || '0'),
            }))

            // Parse uptime
            const uptimeStr = resource.uptime || '0s'

            return NextResponse.json({
                router: {
                    id: router.id,
                    name: router.name,
                    ipAddress: router.ipAddress,
                },
                system: {
                    boardName: resource['board-name'] || 'Unknown',
                    version: resource.version || 'Unknown',
                    architecture: resource['architecture-name'] || 'Unknown',
                    uptime: uptimeStr,
                    cpuLoad: parseInt(resource['cpu-load'] || '0'),
                    cpuCount: parseInt(resource['cpu-count'] || '1'),
                    cpuFrequency: parseInt(resource['cpu-frequency'] || '0'),
                    freeMemory: parseInt(resource['free-memory'] || '0'),
                    totalMemory: parseInt(resource['total-memory'] || '0'),
                    freeHdd: parseInt(resource['free-hdd-space'] || '0'),
                    totalHdd: parseInt(resource['total-hdd-space'] || '0'),
                },
                health: {
                    temperature: health['temperature'] || null,
                    voltage: health['voltage'] || null,
                    current: health['current'] || null,
                },
                connections: {
                    hotspotActive: hotspotActive.length,
                    pppoeActive: pppoeActive.length,
                    totalActive: hotspotActive.length + pppoeActive.length,
                },
                interfaces: interfaceStats,
                logs: logs.slice(-10).reverse().map((log: Record<string, string>) => ({
                    time: log.time,
                    topics: log.topics,
                    message: log.message,
                })),
                timestamp: new Date().toISOString(),
            })
        }

        // Get all routers summary
        const routers = await db.router.findMany()

        const summaries = await Promise.all(
            routers.map(async (router) => {
                try {
                    const api = new RouterOSAPI.RouterOSAPI({
                        host: router.ipAddress,
                        port: router.apiPort,
                        user: router.username,
                        password: router.password,
                        tls: router.useSSL ? {} : undefined,
                        timeout: 5000,
                    })

                    await api.connect()
                    const resource = (await api.write('/system/resource/print'))[0] || {}
                    const hotspot = await api.write('/ip/hotspot/active/print')
                    const pppoe = await api.write('/ppp/active/print')
                    await api.close()

                    return {
                        routerId: router.id,
                        routerName: router.name,
                        status: 'online',
                        cpuLoad: parseInt(resource['cpu-load'] || '0'),
                        memoryUsed: Math.round(
                            ((parseInt(resource['total-memory'] || '0') - parseInt(resource['free-memory'] || '0')) /
                                parseInt(resource['total-memory'] || '1')) * 100
                        ),
                        uptime: resource.uptime || '0s',
                        hotspotActive: hotspot.length,
                        pppoeActive: pppoe.length,
                    }
                } catch {
                    return {
                        routerId: router.id,
                        routerName: router.name,
                        status: 'offline',
                        cpuLoad: 0,
                        memoryUsed: 0,
                        uptime: '-',
                        hotspotActive: 0,
                        pppoeActive: 0,
                    }
                }
            })
        )

        // Get DB stats
        const [customerCount, voucherStats] = await Promise.all([
            db.customer.count(),
            db.voucher.groupBy({ by: ['status'], _count: { _all: true } }),
        ])

        return NextResponse.json({
            routers: summaries,
            totals: {
                routers: routers.length,
                online: summaries.filter(s => s.status === 'online').length,
                offline: summaries.filter(s => s.status === 'offline').length,
                customers: customerCount,
                hotspotActive: summaries.reduce((sum, s) => sum + s.hotspotActive, 0),
                pppoeActive: summaries.reduce((sum, s) => sum + s.pppoeActive, 0),
                vouchersUnused: voucherStats.find(v => v.status === 'UNUSED')?._count._all || 0,
                vouchersActive: voucherStats.find(v => v.status === 'ACTIVE')?._count._all || 0,
            },
            timestamp: new Date().toISOString(),
        })
    } catch (error) {
        console.error('Error fetching monitoring data:', error)
        return NextResponse.json({ error: 'Failed to fetch monitoring data' }, { status: 500 })
    }
}
