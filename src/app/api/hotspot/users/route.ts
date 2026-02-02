import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

interface HotspotUser {
    id: string
    name: string
    server: string
    profile: string
    macAddress: string
    ipAddress: string
    uptime: string
    bytesIn: string
    bytesOut: string
    comment: string
    disabled: boolean
    limitUptime: string
    limitBytesTotal: string
    isActive: boolean
}

// GET /api/hotspot/users - Get all hotspot users from all routers
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')
    const type = searchParams.get('type') || 'all' // 'all', 'active', 'registered'

    try {
        // Get routers with hotspot enabled
        const whereClause = routerId
            ? { id: routerId, hotspotEnabled: true }
            : { hotspotEnabled: true }

        const routers = await db.router.findMany({
            where: whereClause,
        })

        if (routers.length === 0) {
            return NextResponse.json({
                users: [],
                activeUsers: [],
                message: 'No hotspot-enabled routers found'
            })
        }

        const allUsers: (HotspotUser & { routerName: string; routerId: string })[] = []
        const activeUserMap = new Map<string, { uptime: string; bytesIn: string; bytesOut: string; ipAddress: string; macAddress: string }>()

        // Fetch users from each router
        for (const router of routers) {
            try {
                const api = new RouterOSAPI.RouterOSAPI({
                    host: router.ipAddress,
                    port: router.apiPort,
                    user: router.username,
                    password: router.password,
                    tls: router.useSSL ? {} : undefined,
                    timeout: 15000,
                })

                await api.connect()

                // Get active hotspot users first
                const activeUsers = await api.write('/ip/hotspot/active/print')
                console.log(`[Hotspot] Router ${router.name}: ${activeUsers?.length || 0} active users`)

                if (Array.isArray(activeUsers)) {
                    for (const active of activeUsers) {
                        const key = `${router.id}-${active.user || active.name}`
                        activeUserMap.set(key, {
                            uptime: active.uptime || '0s',
                            bytesIn: active['bytes-in'] || '0',
                            bytesOut: active['bytes-out'] || '0',
                            ipAddress: active.address || '',
                            macAddress: active['mac-address'] || '',
                        })
                    }
                }

                // Get all registered hotspot users
                if (type === 'all' || type === 'registered') {
                    const registeredUsers = await api.write('/ip/hotspot/user/print')
                    console.log(`[Hotspot] Router ${router.name}: ${registeredUsers?.length || 0} registered users`)

                    if (Array.isArray(registeredUsers)) {
                        for (const user of registeredUsers) {
                            const key = `${router.id}-${user.name}`
                            const activeData = activeUserMap.get(key)
                            const isActive = !!activeData

                            allUsers.push({
                                id: user['.id'] || '',
                                name: user.name || 'Unknown',
                                server: user.server || 'all',
                                profile: user.profile || 'default',
                                macAddress: activeData?.macAddress || user['mac-address'] || '',
                                ipAddress: activeData?.ipAddress || user.address || '',
                                uptime: activeData?.uptime || '0s',
                                bytesIn: activeData?.bytesIn || '0',
                                bytesOut: activeData?.bytesOut || '0',
                                comment: user.comment || '',
                                disabled: user.disabled === 'true' || user.disabled === true,
                                limitUptime: user['limit-uptime'] || '',
                                limitBytesTotal: user['limit-bytes-total'] || '',
                                isActive,
                                routerName: router.name,
                                routerId: router.id,
                            })
                        }
                    }
                } else if (type === 'active') {
                    // Only active users
                    if (Array.isArray(activeUsers)) {
                        for (const user of activeUsers) {
                            allUsers.push({
                                id: user['.id'] || '',
                                name: user.user || user.name || 'Unknown',
                                server: user.server || '',
                                profile: user.profile || 'default',
                                macAddress: user['mac-address'] || '',
                                ipAddress: user.address || '',
                                uptime: user.uptime || '0s',
                                bytesIn: user['bytes-in'] || '0',
                                bytesOut: user['bytes-out'] || '0',
                                comment: '',
                                disabled: false,
                                limitUptime: '',
                                limitBytesTotal: '',
                                isActive: true,
                                routerName: router.name,
                                routerId: router.id,
                            })
                        }
                    }
                }

                await api.close()
            } catch (error) {
                console.error(`Failed to fetch hotspot users from ${router.name}:`, error)
                // Continue with other routers
            }
        }

        // Sort: active users first, then by name
        allUsers.sort((a, b) => {
            if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
            return a.name.localeCompare(b.name)
        })

        return NextResponse.json({
            users: allUsers,
            totalCount: allUsers.length,
            activeCount: allUsers.filter(u => u.isActive).length,
            routerCount: routers.length,
        })
    } catch (error) {
        console.error('Error fetching hotspot users:', error)
        return NextResponse.json(
            { error: 'Failed to fetch hotspot users' },
            { status: 500 }
        )
    }
}

// POST /api/hotspot/users - Create a new hotspot user
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, name, password, profile = 'default', server = 'all', comment = '', limitUptime, limitBytesTotal } = body

        if (!routerId || !name) {
            return NextResponse.json(
                { error: 'Missing routerId or name' },
                { status: 400 }
            )
        }

        const router = await db.router.findUnique({
            where: { id: routerId },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        const api = new RouterOSAPI.RouterOSAPI({
            host: router.ipAddress,
            port: router.apiPort,
            user: router.username,
            password: router.password,
            tls: router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        const params = [
            `=name=${name}`,
            `=server=${server}`,
            `=profile=${profile}`,
        ]

        if (password) params.push(`=password=${password}`)
        if (comment) params.push(`=comment=${comment}`)
        if (limitUptime) params.push(`=limit-uptime=${limitUptime}`)
        if (limitBytesTotal) params.push(`=limit-bytes-total=${limitBytesTotal}`)

        const result = await api.write('/ip/hotspot/user/add', params)
        await api.close()

        return NextResponse.json({
            success: true,
            message: 'User created',
            id: result?.[0]?.ret || null
        })
    } catch (error) {
        console.error('Error creating hotspot user:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to create user' },
            { status: 500 }
        )
    }
}

// DELETE /api/hotspot/users - Kick active user or delete registered user
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, userId, isActive = false, deleteRegistered = false } = body

        if (!routerId || !userId) {
            return NextResponse.json(
                { error: 'Missing routerId or userId' },
                { status: 400 }
            )
        }

        const router = await db.router.findUnique({
            where: { id: routerId },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        const api = new RouterOSAPI.RouterOSAPI({
            host: router.ipAddress,
            port: router.apiPort,
            user: router.username,
            password: router.password,
            tls: router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        if (isActive) {
            // Kick active user
            await api.write('/ip/hotspot/active/remove', [`=.id=${userId}`])
        }

        if (deleteRegistered) {
            // Delete from registered users
            await api.write('/ip/hotspot/user/remove', [`=.id=${userId}`])
        }

        await api.close()

        return NextResponse.json({
            success: true,
            message: deleteRegistered ? 'User deleted' : 'User disconnected'
        })
    } catch (error) {
        console.error('Error removing user:', error)
        return NextResponse.json(
            { error: 'Failed to remove user' },
            { status: 500 }
        )
    }
}
