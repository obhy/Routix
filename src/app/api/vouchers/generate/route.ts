import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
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

// POST /api/vouchers/generate - Generate vouchers with MikroTik profile name
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const {
            routerId,
            profileName,
            quantity = 10,
            codeLength = 8,
            prefix = '',
            validity = 30,
        } = body

        if (!routerId || !profileName) {
            return NextResponse.json(
                { error: 'Missing routerId or profileName' },
                { status: 400 }
            )
        }

        const router = await db.router.findUnique({ where: { id: routerId } })
        if (!router) {
            return NextResponse.json({ error: 'Router not found' }, { status: 404 })
        }

        // Check if profile exists in local DB, if not create it
        let profile = await db.profile.findFirst({
            where: { routerId, name: profileName, type: 'HOTSPOT' },
        })

        if (!profile) {
            // Create profile in local DB for tracking
            profile = await db.profile.create({
                data: {
                    routerId,
                    name: profileName,
                    type: 'HOTSPOT',
                    validity,
                    price: 0,
                },
            })
        }

        const batchId = `batch_${Date.now()}`
        const vouchers = []
        const usedCodes = new Set<string>()

        // Generate unique codes
        for (let i = 0; i < Math.min(quantity, 100); i++) {
            let code: string
            let attempts = 0

            do {
                code = prefix + generateVoucherCode(codeLength - prefix.length)
                attempts++
            } while (usedCodes.has(code) && attempts < 10)

            usedCodes.add(code)
            vouchers.push({
                routerId,
                profileId: profile.id,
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
            profileName,
        })
    } catch (error) {
        console.error('Error generating vouchers:', error)
        return NextResponse.json(
            { error: error instanceof Error ? error.message : 'Failed to generate vouchers' },
            { status: 500 }
        )
    }
}
