import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

interface HotspotProfile {
    id: string
    name: string
    sharedUsers: string
    rateLimit: string
    sessionTimeout: string
    idleTimeout: string
    keepaliveTimeout: string
    statusAutorefresh: string
    macCookieTimeout: string
    addressPool: string
    parentQueue: string
}

// Helper to format rate limit for display
function formatRateLimit(rateLimit: string): { upload: string; download: string } {
    if (!rateLimit) return { upload: '-', download: '-' }
    const parts = rateLimit.split('/')
    return {
        upload: parts[0] || '-',
        download: parts[1] || parts[0] || '-',
    }
}

// GET /api/hotspot/profiles - Get all hotspot profiles from all routers
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')

    try {
        const whereClause = routerId
            ? { id: routerId, hotspotEnabled: true }
            : { hotspotEnabled: true }

        const routers = await db.router.findMany({
            where: whereClause,
        })

        if (routers.length === 0) {
            return NextResponse.json({
                profiles: [],
                message: 'No hotspot-enabled routers found'
            })
        }

        const allProfiles: (HotspotProfile & { routerName: string; routerId: string })[] = []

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

                const profiles = await api.write('/ip/hotspot/user/profile/print')
                console.log(`[Hotspot] Router ${router.name}: ${profiles?.length || 0} profiles`)

                if (Array.isArray(profiles)) {
                    for (const profile of profiles) {
                        allProfiles.push({
                            id: profile['.id'] || '',
                            name: profile.name || 'unknown',
                            sharedUsers: profile['shared-users'] || '1',
                            rateLimit: profile['rate-limit'] || '',
                            sessionTimeout: profile['session-timeout'] || '',
                            idleTimeout: profile['idle-timeout'] || '',
                            keepaliveTimeout: profile['keepalive-timeout'] || '',
                            statusAutorefresh: profile['status-autorefresh'] || '',
                            macCookieTimeout: profile['mac-cookie-timeout'] || '',
                            addressPool: profile['address-pool'] || '',
                            parentQueue: profile['parent-queue'] || '',
                            routerName: router.name,
                            routerId: router.id,
                        })
                    }
                }

                await api.close()
            } catch (error) {
                console.error(`Failed to fetch profiles from ${router.name}:`, error)
            }
        }

        return NextResponse.json({
            profiles: allProfiles,
            totalCount: allProfiles.length,
        })
    } catch (error) {
        console.error('Error fetching hotspot profiles:', error)
        return NextResponse.json(
            { error: 'Failed to fetch hotspot profiles' },
            { status: 500 }
        )
    }
}

// POST /api/hotspot/profiles - Create a new profile
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            routerId,
            name,
            sharedUsers = '1',
            rateLimit = '',
            sessionTimeout = '',
            idleTimeout = '',
            addressPool = '',
        } = body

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
            `=shared-users=${sharedUsers}`,
        ]

        if (rateLimit) params.push(`=rate-limit=${rateLimit}`)
        if (sessionTimeout) params.push(`=session-timeout=${sessionTimeout}`)
        if (idleTimeout) params.push(`=idle-timeout=${idleTimeout}`)
        if (addressPool) params.push(`=address-pool=${addressPool}`)

        const result = await api.write('/ip/hotspot/user/profile/add', params)
        await api.close()

        return NextResponse.json({
            success: true,
            message: 'Profile created',
            id: result?.[0]?.ret || null
        })
    } catch (error) {
        console.error('Error creating profile:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to create profile' },
            { status: 500 }
        )
    }
}

// PATCH /api/hotspot/profiles - Update a profile
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            routerId,
            profileId,
            sharedUsers,
            rateLimit,
            sessionTimeout,
            idleTimeout,
        } = body

        if (!routerId || !profileId) {
            return NextResponse.json(
                { error: 'Missing routerId or profileId' },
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

        const params = [`=.id=${profileId}`]
        if (sharedUsers !== undefined) params.push(`=shared-users=${sharedUsers}`)
        if (rateLimit !== undefined) params.push(`=rate-limit=${rateLimit}`)
        if (sessionTimeout !== undefined) params.push(`=session-timeout=${sessionTimeout}`)
        if (idleTimeout !== undefined) params.push(`=idle-timeout=${idleTimeout}`)

        await api.write('/ip/hotspot/user/profile/set', params)
        await api.close()

        return NextResponse.json({ success: true, message: 'Profile updated' })
    } catch (error) {
        console.error('Error updating profile:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to update profile' },
            { status: 500 }
        )
    }
}

// DELETE /api/hotspot/profiles - Delete a profile
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, profileId } = body

        if (!routerId || !profileId) {
            return NextResponse.json(
                { error: 'Missing routerId or profileId' },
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
        await api.write('/ip/hotspot/user/profile/remove', [`=.id=${profileId}`])
        await api.close()

        return NextResponse.json({ success: true, message: 'Profile deleted' })
    } catch (error) {
        console.error('Error deleting profile:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to delete profile' },
            { status: 500 }
        )
    }
}
