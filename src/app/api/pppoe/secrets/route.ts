import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

interface PPPoESecret {
    id: string
    name: string
    password: string
    service: string
    profile: string
    localAddress: string
    remoteAddress: string
    comment: string
    disabled: boolean
    isActive: boolean
    callerID: string
    uptime: string
    bytesIn: string
    bytesOut: string
}

// GET /api/pppoe/secrets
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')

    try {
        const whereClause = routerId
            ? { id: routerId, pppoeEnabled: true }
            : { pppoeEnabled: true }

        const routers = await db.router.findMany({
            where: whereClause,
        })

        if (routers.length === 0) {
            return NextResponse.json({
                secrets: [],
                message: 'No PPPoE-enabled routers found'
            })
        }

        const allSecrets: (PPPoESecret & { routerName: string; routerId: string })[] = []
        const activeMap = new Map<string, { uptime: string; bytesIn: string; bytesOut: string; callerID: string }>()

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

                // Get active PPPoE connections
                const activeConnections = await api.write('/ppp/active/print')
                if (Array.isArray(activeConnections)) {
                    for (const conn of activeConnections) {
                        const key = `${router.id}-${conn.name}`
                        activeMap.set(key, {
                            uptime: conn.uptime || '0s',
                            bytesIn: conn['bytes-in']?.toString() || '0',
                            bytesOut: conn['bytes-out']?.toString() || '0',
                            callerID: conn['caller-id'] || '',
                        })
                    }
                }

                // Get all PPPoE secrets
                const secrets = await api.write('/ppp/secret/print')
                console.log(`[PPPoE] Router ${router.name}: ${secrets?.length || 0} secrets`)

                if (Array.isArray(secrets)) {
                    for (const secret of secrets) {
                        const key = `${router.id}-${secret.name}`
                        const activeData = activeMap.get(key)
                        const isActive = !!activeData

                        allSecrets.push({
                            id: secret['.id'] || '',
                            name: secret.name || '',
                            password: '••••••',  // Never expose password
                            service: secret.service || 'pppoe',
                            profile: secret.profile || 'default',
                            localAddress: secret['local-address'] || '',
                            remoteAddress: secret['remote-address'] || '',
                            comment: secret.comment || '',
                            disabled: secret.disabled === 'true' || secret.disabled === true,
                            isActive,
                            callerID: activeData?.callerID || '',
                            uptime: activeData?.uptime || '0s',
                            bytesIn: activeData?.bytesIn || '0',
                            bytesOut: activeData?.bytesOut || '0',
                            routerName: router.name,
                            routerId: router.id,
                        })
                    }
                }

                await api.close()
            } catch (error) {
                console.error(`Failed to fetch PPPoE secrets from ${router.name}:`, error)
            }
        }

        // Sort: active first, then by name
        allSecrets.sort((a, b) => {
            if (a.isActive !== b.isActive) return a.isActive ? -1 : 1
            return a.name.localeCompare(b.name)
        })

        return NextResponse.json({
            secrets: allSecrets,
            totalCount: allSecrets.length,
            activeCount: allSecrets.filter(s => s.isActive).length,
        })
    } catch (error) {
        console.error('Error fetching PPPoE secrets:', error)
        return NextResponse.json(
            { error: 'Failed to fetch PPPoE secrets' },
            { status: 500 }
        )
    }
}

// POST /api/pppoe/secrets - Create new secret
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, name, password, profile = 'default', service = 'pppoe', localAddress, remoteAddress, comment } = body

        if (!routerId || !name || !password) {
            return NextResponse.json(
                { error: 'Missing routerId, name, or password' },
                { status: 400 }
            )
        }

        const router = await db.router.findUnique({ where: { id: routerId } })
        if (!router) {
            return NextResponse.json({ error: 'Router not found' }, { status: 404 })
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
            `=password=${password}`,
            `=service=${service}`,
            `=profile=${profile}`,
        ]

        if (localAddress) params.push(`=local-address=${localAddress}`)
        if (remoteAddress) params.push(`=remote-address=${remoteAddress}`)
        if (comment) params.push(`=comment=${comment}`)

        const result = await api.write('/ppp/secret/add', params)
        await api.close()

        return NextResponse.json({ success: true, message: 'Secret created', id: result?.[0]?.ret })
    } catch (error) {
        console.error('Error creating PPPoE secret:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to create secret' },
            { status: 500 }
        )
    }
}

// DELETE /api/pppoe/secrets
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, secretId, isActive, disconnectOnly } = body

        if (!routerId) {
            return NextResponse.json({ error: 'Missing routerId' }, { status: 400 })
        }

        const router = await db.router.findUnique({ where: { id: routerId } })
        if (!router) {
            return NextResponse.json({ error: 'Router not found' }, { status: 404 })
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
            // Find and disconnect active connection
            const activeConns = await api.write('/ppp/active/print')
            if (Array.isArray(activeConns)) {
                for (const conn of activeConns) {
                    if (conn['.id'] === secretId || conn.name === body.name) {
                        await api.write('/ppp/active/remove', [`=.id=${conn['.id']}`])
                        break
                    }
                }
            }
        }

        if (!disconnectOnly && secretId) {
            await api.write('/ppp/secret/remove', [`=.id=${secretId}`])
        }

        await api.close()

        return NextResponse.json({
            success: true,
            message: disconnectOnly ? 'Disconnected' : 'Secret deleted'
        })
    } catch (error) {
        console.error('Error removing PPPoE secret:', error)
        return NextResponse.json(
            { error: 'Failed to remove secret' },
            { status: 500 }
        )
    }
}
