import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import crypto from 'crypto'

// POST /api/webhooks/tripay - Tripay callback handler
export async function POST(request: NextRequest) {
    try {
        const body = await request.text()
        const data = JSON.parse(body)

        // Get private key for signature validation
        const privateKeySetting = await db.setting.findUnique({
            where: { key: 'tripay_private_key' }
        })

        if (!privateKeySetting) {
            console.error('Tripay private key not configured')
            return NextResponse.json({ success: false, message: 'Webhook not configured' }, { status: 400 })
        }

        // Validate signature
        const signature = request.headers.get('X-Callback-Signature')
        const expectedSignature = crypto
            .createHmac('sha256', privateKeySetting.value)
            .update(body)
            .digest('hex')

        if (signature !== expectedSignature) {
            console.error('Invalid Tripay signature')
            return NextResponse.json({ success: false, message: 'Invalid signature' }, { status: 403 })
        }

        // Find payment by external ID (merchant_ref)
        const payment = await db.payment.findFirst({
            where: { externalId: data.merchant_ref }
        })

        if (!payment) {
            console.error('Payment not found:', data.merchant_ref)
            return NextResponse.json({ success: false, message: 'Payment not found' }, { status: 404 })
        }

        // Map Tripay status to our status
        let status = 'PENDING'
        if (data.status === 'PAID') status = 'SUCCESS'
        else if (data.status === 'EXPIRED') status = 'EXPIRED'
        else if (data.status === 'FAILED') status = 'FAILED'

        // Update payment
        await db.payment.update({
            where: { id: payment.id },
            data: {
                status,
                transactionId: data.reference,
                paidAt: status === 'SUCCESS' ? new Date() : undefined,
                webhookData: body,
            }
        })

        // If paid, activate customer
        if (status === 'SUCCESS' && payment.customerId) {
            await db.customer.update({
                where: { id: payment.customerId },
                data: {
                    status: 'ACTIVE',
                    startedAt: new Date(),
                    isolatedAt: null,
                }
            })
        }

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Tripay webhook error:', error)
        return NextResponse.json({ success: false, message: 'Internal error' }, { status: 500 })
    }
}
