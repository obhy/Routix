import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import RouterOSAPI from 'node-routeros'
import { randomBytes } from 'crypto'

function generateVoucherCode(length: number = 8): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''
    const bytes = randomBytes(length)
    for (let i = 0; i < length; i++) {
        code += chars[bytes[i] % chars.length]
    }
    return code
}

// GET /api/vouchers
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const routerId = searchParams.get('routerId')
    const status = searchParams.get('status')

    try {
        const where: Record<string, unknown> = {}
        if (routerId && routerId !== 'all') where.routerId = routerId
        if (status && status !== 'all') where.status = status

        const vouchers = await db.voucher.findMany({
            where,
            include: {
                router: { select: { name: true } },
                profile: { select: { name: true, rateLimit: true, validity: true } },
            },
            orderBy: { createdAt: 'desc' },
        })

        const stats = await db.voucher.groupBy({
            by: ['status'],
            _count: { _all: true },
        })

        return NextResponse.json({
            vouchers: vouchers.map(v => ({
                id: v.id,
                code: v.code,
                status: v.status,
                profileName: v.profile.name,
                profileId: v.profileId,
                rateLimit: v.profile.rateLimit,
                validity: v.profile.validity,
                routerName: v.router.name,
                routerId: v.routerId,
                usedAt: v.usedAt,
                usedBy: v.usedBy,
                expiredAt: v.expiredAt,
                batchId: v.batchId,
                createdAt: v.createdAt,
            })),
            stats: {
                total: vouchers.length,
                unused: stats.find(s => s.status === 'UNUSED')?._count._all || 0,
                active: stats.find(s => s.status === 'ACTIVE')?._count._all || 0,
                used: stats.find(s => s.status === 'USED')?._count._all || 0,
            },
        })
    } catch (error) {
        console.error('Error fetching vouchers:', error)
        return NextResponse.json({ error: 'Failed to fetch vouchers' }, { status: 500 })
    }
}

// POST /api/vouchers - Generate vouchers
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { routerId, profileId, quantity = 1, codeLength = 8, prefix = '' } = body

        if (!routerId || !profileId) {
            return NextResponse.json({ error: 'Missing routerId or profileId' }, { status: 400 })
        }

        const router = await db.router.findUnique({ where: { id: routerId } })
        if (!router) return NextResponse.json({ error: 'Router not found' }, { status: 404 })

        const profile = await db.profile.findUnique({ where: { id: profileId } })
        if (!profile) return NextResponse.json({ error: 'Profile not found' }, { status: 404 })

        const batchId = `batch_${Date.now()}`
        const vouchers = []

        for (let i = 0; i < Math.min(quantity, 100); i++) {
            const code = prefix + generateVoucherCode(codeLength - prefix.length)
            vouchers.push({
                routerId,
                profileId,
                code,
                status: 'UNUSED',
                batchId,
            })
        }

        await db.voucher.createMany({ data: vouchers })

        return NextResponse.json({
            success: true,
            message: `Generated ${vouchers.length} vouchers`,
            batchId,
            count: vouchers.length,
        })
    } catch (error) {
        console.error('Error generating vouchers:', error)
        return NextResponse.json({ error: 'Failed to generate vouchers' }, { status: 500 })
    }
}

// PATCH /api/vouchers - Activate voucher (use it)
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json()
        const { code, username } = body

        if (!code) {
            return NextResponse.json({ error: 'Missing voucher code' }, { status: 400 })
        }

        const voucher = await db.voucher.findUnique({
            where: { code },
            include: { router: true, profile: true },
        })

        if (!voucher) return NextResponse.json({ error: 'Voucher not found' }, { status: 404 })
        if (voucher.status !== 'UNUSED') return NextResponse.json({ error: `Voucher is ${voucher.status}` }, { status: 400 })

        // Create hotspot user in MikroTik
        const api = new RouterOSAPI.RouterOSAPI({
            host: voucher.router.ipAddress,
            port: voucher.router.apiPort,
            user: voucher.router.username,
            password: voucher.router.password,
            tls: voucher.router.useSSL ? {} : undefined,
            timeout: 10000,
        })

        await api.connect()

        const voucherUsername = username || voucher.code
        const params = [
            `=name=${voucherUsername}`,
            `=password=${voucher.code}`,
            `=profile=${voucher.profile.name}`,
            `=comment=Voucher: ${voucher.code}`,
        ]

        if (voucher.profile.sessionTimeout) {
            params.push(`=limit-uptime=${voucher.profile.sessionTimeout}`)
        }

        await api.write('/ip/hotspot/user/add', params)
        await api.close()

        // Update voucher status
        const validity = voucher.profile.validity || 30
        const expiredAt = new Date()
        expiredAt.setDate(expiredAt.getDate() + validity)

        await db.voucher.update({
            where: { id: voucher.id },
            data: {
                status: 'ACTIVE',
                usedAt: new Date(),
                usedBy: voucherUsername,
                expiredAt,
            },
        })

        return NextResponse.json({
            success: true,
            message: 'Voucher activated',
            username: voucherUsername,
            expiredAt,
        })
    } catch (error) {
        console.error('Error activating voucher:', error)
        return NextResponse.json({ error: 'Failed to activate voucher' }, { status: 500 })
    }
}

// DELETE /api/vouchers
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json()
        const { id, batchId, deleteAll } = body

        if (id) {
            await db.voucher.delete({ where: { id } })
            return NextResponse.json({ success: true, message: 'Voucher deleted' })
        }

        if (batchId) {
            const result = await db.voucher.deleteMany({ where: { batchId, status: 'UNUSED' } })
            return NextResponse.json({ success: true, message: `Deleted ${result.count} vouchers` })
        }

        if (deleteAll) {
            const result = await db.voucher.deleteMany({ where: { status: 'UNUSED' } })
            return NextResponse.json({ success: true, message: `Deleted ${result.count} vouchers` })
        }

        return NextResponse.json({ error: 'Missing id, batchId, or deleteAll' }, { status: 400 })
    } catch (error) {
        console.error('Error deleting vouchers:', error)
        return NextResponse.json({ error: 'Failed to delete vouchers' }, { status: 500 })
    }
}
