import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// GET /api/profiles - Get profiles from local DB
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')
    const type = searchParams.get('type') // HOTSPOT or PPPOE

    try {
        const where: Record<string, unknown> = {}
        if (routerId && routerId !== 'all') where.routerId = routerId
        if (type) where.type = type

        const profiles = await db.profile.findMany({
            where,
            include: {
                router: { select: { name: true } },
            },
            orderBy: { name: 'asc' },
        })

        return NextResponse.json({
            profiles: profiles.map(p => ({
                id: p.id,
                name: p.name,
                type: p.type,
                rateLimit: p.rateLimit,
                burstLimit: p.burstLimit,
                dataLimit: p.dataLimit?.toString(),
                sessionTimeout: p.sessionTimeout,
                idleTimeout: p.idleTimeout,
                addressPool: p.addressPool,
                price: p.price,
                validity: p.validity,
                routerName: p.router.name,
                routerId: p.routerId,
                mikrotikId: p.mikrotikId,
            })),
        })
    } catch (error) {
        console.error('Error fetching profiles:', error)
        return NextResponse.json({ error: 'Failed to fetch profiles' }, { status: 500 })
    }
}

// POST /api/profiles - Create profile in local DB
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, name, type, rateLimit, sessionTimeout, idleTimeout, price, validity } = body

        if (!routerId || !name || !type) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const profile = await db.profile.create({
            data: {
                routerId,
                name,
                type,
                rateLimit,
                sessionTimeout,
                idleTimeout,
                price: price || 0,
                validity: validity || 30,
            },
        })

        return NextResponse.json({ success: true, profile })
    } catch (error) {
        console.error('Error creating profile:', error)
        return NextResponse.json({ error: 'Failed to create profile' }, { status: 500 })
    }
}

// PATCH /api/profiles - Update profile
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, ...data } = body

        if (!id) {
            return NextResponse.json({ error: 'Missing profile id' }, { status: 400 })
        }

        const profile = await db.profile.update({
            where: { id },
            data,
        })

        return NextResponse.json({ success: true, profile })
    } catch (error) {
        console.error('Error updating profile:', error)
        return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
    }
}

// DELETE /api/profiles
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { id } = body

        if (!id) {
            return NextResponse.json({ error: 'Missing profile id' }, { status: 400 })
        }

        await db.profile.delete({ where: { id } })
        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error deleting profile:', error)
        return NextResponse.json({ error: 'Failed to delete profile' }, { status: 500 })
    }
}
