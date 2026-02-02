import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'

// GET /api/customers
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')
    const type = searchParams.get('type') // HOTSPOT or PPPOE
    const status = searchParams.get('status') // ACTIVE, ISOLATED, EXPIRED, DISABLED

    try {
        const where: Record<string, unknown> = {}
        if (routerId && routerId !== 'all') where.routerId = routerId
        if (type && type !== 'all') where.type = type
        if (status && status !== 'all') where.status = status

        const customers = await db.customer.findMany({
            where,
            include: {
                router: { select: { name: true } },
                profile: { select: { name: true, rateLimit: true } },
            },
            orderBy: { createdAt: 'desc' },
        })

        const stats = await db.customer.groupBy({
            by: ['status'],
            _count: { _all: true },
        })

        return NextResponse.json({
            customers: customers.map(c => ({
                id: c.id,
                username: c.username,
                name: c.name,
                phone: c.phone,
                email: c.email,
                address: c.address,
                type: c.type,
                status: c.status,
                profileName: c.profile?.name || '-',
                rateLimit: c.profile?.rateLimit,
                monthlyFee: c.monthlyFee,
                startedAt: c.startedAt,
                expiredAt: c.expiredAt,
                isolatedAt: c.isolatedAt,
                routerName: c.router.name,
                routerId: c.routerId,
                comment: c.comment,
                createdAt: c.createdAt,
            })),
            stats: {
                total: customers.length,
                active: stats.find(s => s.status === 'ACTIVE')?._count._all || 0,
                isolated: stats.find(s => s.status === 'ISOLATED')?._count._all || 0,
                expired: stats.find(s => s.status === 'EXPIRED')?._count._all || 0,
            },
        })
    } catch (error) {
        console.error('Error fetching customers:', error)
        return NextResponse.json({ error: 'Failed to fetch customers' }, { status: 500 })
    }
}

// POST /api/customers - Create customer
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            routerId, username, password, type, name, phone, email, address,
            profileId, profileName, monthlyFee, expiredAt, comment,
        } = body

        if (!routerId || !username || !password || !type) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
        }

        const router = await db.router.findUnique({ where: { id: routerId } })
        if (!router) return NextResponse.json({ error: 'Router not found' }, { status: 404 })

        // Create in MikroTik
        const api = new RouterOSAPI.RouterOSAPI({
            host: router.ipAddress,
            port: router.apiPort,
            user: router.username,
            password: router.password,
            tls: router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        let mikrotikId = ''
        if (type === 'HOTSPOT') {
            const params = [
                `=name=${username}`,
                `=password=${password}`,
            ]
            if (profileName) params.push(`=profile=${profileName}`)
            if (comment) params.push(`=comment=${comment}`)

            const result = await api.write('/ip/hotspot/user/add', params)
            mikrotikId = result[0]?.ret || ''
        } else if (type === 'PPPOE') {
            const params = [
                `=name=${username}`,
                `=password=${password}`,
                `=service=pppoe`,
            ]
            if (profileName) params.push(`=profile=${profileName}`)
            if (comment) params.push(`=comment=${comment}`)

            const result = await api.write('/ppp/secret/add', params)
            mikrotikId = result[0]?.ret || ''
        }

        await api.close()

        // Create in local DB
        const customer = await db.customer.create({
            data: {
                routerId,
                username,
                password,
                type,
                name,
                phone,
                email,
                address,
                profileId,
                monthlyFee: monthlyFee || 0,
                status: 'ACTIVE',
                startedAt: new Date(),
                expiredAt: expiredAt ? new Date(expiredAt) : null,
                mikrotikId,
                comment,
            },
        })

        return NextResponse.json({ success: true, customer })
    } catch (error) {
        console.error('Error creating customer:', error)
        return NextResponse.json({
            error: error instanceof Error ? error.message : 'Failed to create customer'
        }, { status: 500 })
    }
}

// PATCH /api/customers - Update customer status (isolate/enable)
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, action, ...updateData } = body // action: 'isolate', 'enable', 'update'

        if (!id) {
            return NextResponse.json({ error: 'Missing customer id' }, { status: 400 })
        }

        const customer = await db.customer.findUnique({
            where: { id },
            include: { router: true },
        })

        if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

        const api = new RouterOSAPI.RouterOSAPI({
            host: customer.router.ipAddress,
            port: customer.router.apiPort,
            user: customer.router.username,
            password: customer.router.password,
            tls: customer.router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        if (action === 'isolate') {
            // Disable in MikroTik
            if (customer.type === 'HOTSPOT' && customer.mikrotikId) {
                await api.write('/ip/hotspot/user/set', [
                    `=.id=${customer.mikrotikId}`,
                    '=disabled=yes',
                ])
            } else if (customer.type === 'PPPOE' && customer.mikrotikId) {
                await api.write('/ppp/secret/set', [
                    `=.id=${customer.mikrotikId}`,
                    '=disabled=yes',
                ])
            }

            await db.customer.update({
                where: { id },
                data: { status: 'ISOLATED', isolatedAt: new Date() },
            })
        } else if (action === 'enable') {
            // Enable in MikroTik
            if (customer.type === 'HOTSPOT' && customer.mikrotikId) {
                await api.write('/ip/hotspot/user/set', [
                    `=.id=${customer.mikrotikId}`,
                    '=disabled=no',
                ])
            } else if (customer.type === 'PPPOE' && customer.mikrotikId) {
                await api.write('/ppp/secret/set', [
                    `=.id=${customer.mikrotikId}`,
                    '=disabled=no',
                ])
            }

            await db.customer.update({
                where: { id },
                data: { status: 'ACTIVE', isolatedAt: null },
            })
        } else {
            // General update
            await db.customer.update({ where: { id }, data: updateData })
        }

        await api.close()

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error updating customer:', error)
        return NextResponse.json({ error: 'Failed to update customer' }, { status: 500 })
    }
}

// DELETE /api/customers
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { id } = body

        if (!id) {
            return NextResponse.json({ error: 'Missing customer id' }, { status: 400 })
        }

        const customer = await db.customer.findUnique({
            where: { id },
            include: { router: true },
        })

        if (!customer) return NextResponse.json({ error: 'Customer not found' }, { status: 404 })

        // Delete from MikroTik
        const api = new RouterOSAPI.RouterOSAPI({
            host: customer.router.ipAddress,
            port: customer.router.apiPort,
            user: customer.router.username,
            password: customer.router.password,
            tls: customer.router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        if (customer.type === 'HOTSPOT' && customer.mikrotikId) {
            await api.write('/ip/hotspot/user/remove', [`=.id=${customer.mikrotikId}`])
        } else if (customer.type === 'PPPOE' && customer.mikrotikId) {
            await api.write('/ppp/secret/remove', [`=.id=${customer.mikrotikId}`])
        }

        await api.close()

        // Delete from local DB
        await db.customer.delete({ where: { id } })

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error deleting customer:', error)
        return NextResponse.json({ error: 'Failed to delete customer' }, { status: 500 })
    }
}
