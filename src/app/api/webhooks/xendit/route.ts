import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// POST /api/webhooks/xendit - Xendit callback handler
export async function POST(request: NextRequest) {
    try {
        const body = await request.text()
        const data = JSON.parse(body)

        // Get callback token for validation
        const callbackTokenSetting = await db.setting.findUnique({
            where: { key: 'xendit_callback_token' }
        })

        if (!callbackTokenSetting) {
            console.error('Xendit callback token not configured')
            return NextResponse.json({ success: false }, { status: 400 })
        }

        // Validate callback token from header
        const headerToken = request.headers.get('x-callback-token')
        if (headerToken !== callbackTokenSetting.value) {
            console.error('Invalid Xendit callback token')
            return NextResponse.json({ success: false }, { status: 403 })
        }

        // Handle different webhook events
        // QR payment events use 'external_id' or 'reference_id'
        const externalId = data.external_id || data.reference_id || data.id

        // Find payment
        const payment = await db.payment.findFirst({
            where: { externalId }
        })

        if (!payment) {
            console.error('Payment not found:', externalId)
            return NextResponse.json({ success: false }, { status: 404 })
        }

        // Map Xendit status
        let status = 'PENDING'
        if (data.status === 'COMPLETED' || data.status === 'PAID' || data.status === 'SETTLED') {
            status = 'SUCCESS'
        } else if (data.status === 'EXPIRED') {
            status = 'EXPIRED'
        } else if (data.status === 'FAILED') {
            status = 'FAILED'
        }

        // Update payment
        await db.payment.update({
            where: { id: payment.id },
            data: {
                status,
                transactionId: data.id,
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
        console.error('Xendit webhook error:', error)
        return NextResponse.json({ success: false }, { status: 500 })
    }
}
