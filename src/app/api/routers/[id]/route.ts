import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { mikrotikPool } from '@/lib/mikrotik'

interface RouteParams {
    params: Promise<{ id: string }>
}

// GET /api/routers/[id] - Get a single router
export async function GET(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params

        const router = await db.router.findUnique({
            where: { id },
            include: {
                _count: {
                    select: {
                        customers: true,
                        vouchers: true,
                        profiles: true,
                    },
                },
            },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        return NextResponse.json({
            ...router,
            password: '********',
        })
    } catch (error) {
        console.error('Error fetching router:', error)
        return NextResponse.json(
            { error: 'Failed to fetch router' },
            { status: 500 }
        )
    }
}

// PATCH /api/routers/[id] - Update a router
export async function PATCH(request: NextRequest, { params }: RouteParams) {
    try {
        const { id } = await params
        const body = await request.json()

        const router = await db.router.findUnique({
            where: { id },
        })

        if (!router) {
            return NextResponse.json(
                { error: 'Router not found' },
                { status: 404 }
            )
        }

        // Update router
        const updated = await db.router.update({
            where: { id },
            data: {
                name: body.name ?? router.name,
                ipAddress: body.ipAddress ?? router.ipAddress,
                apiPort: body.apiPort ?? router.apiPort,
                useSSL: body.useSSL ?? router.useSSL,
                username: body.username ?? router.username,
                password: body.password ?? router.password,
                hotspotEnabled: body.hotspotEnabled ?? router.hotspotEnabled,
                pppoeEnabled: body.pppoeEnabled ?? router.pppoeEnabled,
            },
        })

        // Remove from pool to force reconnection
        await mikrotikPool.removeConnection(id)

        return NextResponse.json({
            ...updated,
            password: '********',
        })
    } catch (error) {
        console.error('Error updating router:', error)
        return NextResponse.json(
            { error: 'Failed to update router' },
            { status: 500 }
        )
    }
}

// DELETE /api/routers/[id] - Delete a router
export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

        // Remove from connection pool
        await mikrotikPool.removeConnection(id)

        // Delete router (cascade will delete related records)
        await db.router.delete({
            where: { id },
        })

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error deleting router:', error)
        return NextResponse.json(
            { error: 'Failed to delete router' },
            { status: 500 }
        )
    }
}
