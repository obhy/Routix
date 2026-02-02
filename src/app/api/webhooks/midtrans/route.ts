import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import crypto from 'crypto'

// POST /api/webhooks/midtrans - Midtrans notification handler
export async function POST(request: NextRequest) {
    try {
        const body = await request.text()
        const data = JSON.parse(body)

        // Get server key for signature validation
        const serverKeySetting = await db.setting.findUnique({
            where: { key: 'midtrans_server_key' }
        })

        if (!serverKeySetting) {
            console.error('Midtrans server key not configured')
            return NextResponse.json({ status: 'error' }, { status: 400 })
        }

        // Validate signature
        // signature_key = SHA512(order_id + status_code + gross_amount + server_key)
        const signatureKey = data.signature_key
        const expectedSignature = crypto
            .createHash('sha512')
            .update(data.order_id + data.status_code + data.gross_amount + serverKeySetting.value)
            .digest('hex')

        if (signatureKey !== expectedSignature) {
            console.error('Invalid Midtrans signature')
            return NextResponse.json({ status: 'error' }, { status: 403 })
        }

        // Find payment by order_id (external_id)
        const payment = await db.payment.findFirst({
            where: { externalId: data.order_id }
        })

        if (!payment) {
            console.error('Payment not found:', data.order_id)
            return NextResponse.json({ status: 'error' }, { status: 404 })
        }

        // Map Midtrans transaction_status
        let status = 'PENDING'
        const txStatus = data.transaction_status

        if (txStatus === 'capture' || txStatus === 'settlement') {
            // Check fraud_status for capture
            if (data.fraud_status === 'accept' || txStatus === 'settlement') {
                status = 'SUCCESS'
            }
        } else if (txStatus === 'expire') {
            status = 'EXPIRED'
        } else if (txStatus === 'cancel' || txStatus === 'deny') {
            status = 'FAILED'
        }

        // Update payment
        await db.payment.update({
            where: { id: payment.id },
            data: {
                status,
                transactionId: data.transaction_id,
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

        return NextResponse.json({ status: 'ok' })
    } catch (error) {
        console.error('Midtrans webhook error:', error)
        return NextResponse.json({ status: 'error' }, { status: 500 })
    }
}
