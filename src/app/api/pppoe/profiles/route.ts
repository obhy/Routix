import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

interface PPPoEProfile {
    id: string
    name: string
    localAddress: string
    remoteAddress: string
    rateLimit: string
    onlyOne: string
    bridgeLearning: string
    changeTcpMss: string
    useCompression: string
    useEncryption: string
    sessionTimeout: string
    idleTimeout: string
}

// GET /api/pppoe/profiles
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
            return NextResponse.json({ profiles: [] })
        }

        const allProfiles: (PPPoEProfile & { routerName: string; routerId: string })[] = []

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

                const profiles = await api.write('/ppp/profile/print')
                console.log(`[PPPoE] Router ${router.name}: ${profiles?.length || 0} profiles`)

                if (Array.isArray(profiles)) {
                    for (const profile of profiles) {
                        allProfiles.push({
                            id: profile['.id'] || '',
                            name: profile.name || '',
                            localAddress: profile['local-address'] || '',
                            remoteAddress: profile['remote-address'] || '',
                            rateLimit: profile['rate-limit'] || '',
                            onlyOne: profile['only-one'] || 'default',
                            bridgeLearning: profile['bridge-learning'] || '',
                            changeTcpMss: profile['change-tcp-mss'] || '',
                            useCompression: profile['use-compression'] || '',
                            useEncryption: profile['use-encryption'] || '',
                            sessionTimeout: profile['session-timeout'] || '',
                            idleTimeout: profile['idle-timeout'] || '',
                            routerName: router.name,
                            routerId: router.id,
                        })
                    }
                }

                await api.close()
            } catch (error) {
                console.error(`Failed to fetch PPPoE profiles from ${router.name}:`, error)
            }
        }

        return NextResponse.json({
            profiles: allProfiles,
            totalCount: allProfiles.length,
        })
    } catch (error) {
        console.error('Error fetching PPPoE profiles:', error)
        return NextResponse.json({ error: 'Failed to fetch profiles' }, { status: 500 })
    }
}

// POST /api/pppoe/profiles
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, name, localAddress, remoteAddress, rateLimit, sessionTimeout, idleTimeout, onlyOne } = body

        if (!routerId || !name) {
            return NextResponse.json({ error: 'Missing routerId or name' }, { status: 400 })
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

        const params = [`=name=${name}`]
        if (localAddress) params.push(`=local-address=${localAddress}`)
        if (remoteAddress) params.push(`=remote-address=${remoteAddress}`)
        if (rateLimit) params.push(`=rate-limit=${rateLimit}`)
        if (sessionTimeout) params.push(`=session-timeout=${sessionTimeout}`)
        if (idleTimeout) params.push(`=idle-timeout=${idleTimeout}`)
        if (onlyOne) params.push(`=only-one=${onlyOne}`)

        const result = await api.write('/ppp/profile/add', params)
        await api.close()

        return NextResponse.json({ success: true, message: 'Profile created', id: result?.[0]?.ret })
    } catch (error) {
        console.error('Error creating PPPoE profile:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to create profile' },
            { status: 500 }
        )
    }
}

// PATCH /api/pppoe/profiles
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, profileId, rateLimit, sessionTimeout, idleTimeout, onlyOne } = body

        if (!routerId || !profileId) {
            return NextResponse.json({ error: 'Missing routerId or profileId' }, { status: 400 })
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

        const params = [`=.id=${profileId}`]
        if (rateLimit !== undefined) params.push(`=rate-limit=${rateLimit}`)
        if (sessionTimeout !== undefined) params.push(`=session-timeout=${sessionTimeout}`)
        if (idleTimeout !== undefined) params.push(`=idle-timeout=${idleTimeout}`)
        if (onlyOne !== undefined) params.push(`=only-one=${onlyOne}`)

        await api.write('/ppp/profile/set', params)
        await api.close()

        return NextResponse.json({ success: true, message: 'Profile updated' })
    } catch (error) {
        console.error('Error updating PPPoE profile:', error)
        return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
    }
}

// DELETE /api/pppoe/profiles
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, profileId } = body

        if (!routerId || !profileId) {
            return NextResponse.json({ error: 'Missing routerId or profileId' }, { status: 400 })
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
        await api.write('/ppp/profile/remove', [`=.id=${profileId}`])
        await api.close()

        return NextResponse.json({ success: true, message: 'Profile deleted' })
    } catch (error) {
        console.error('Error deleting PPPoE profile:', error)
        return NextResponse.json({ error: 'Failed to delete profile' }, { status: 500 })
    }
}
