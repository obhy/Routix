import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

const SETTING_KEYS = [
    'tripay_enabled',
    'tripay_api_key',
    'tripay_private_key',
    'tripay_merchant_code',
    'xendit_enabled',
    'xendit_api_key',
    'xendit_callback_token',
    'midtrans_enabled',
    'midtrans_server_key',
    'midtrans_client_key',
    'midtrans_is_production',
    'billing_processing_fee',
]

const SECRET_KEYS = [
    'tripay_api_key',
    'tripay_private_key',
    'xendit_api_key',
    'xendit_callback_token',
    'midtrans_server_key',
    'midtrans_client_key',
]

function maskSecret(value: string): string {
    if (!value || value.length < 8) return '••••••••'
    return value.slice(0, 4) + '••••••••' + value.slice(-4)
}

// GET /api/billing - Get billing settings
export async function GET() {
    try {
        const settings = await db.setting.findMany({
            where: { key: { in: SETTING_KEYS } }
        })

        const result: Record<string, string> = {}
        for (const setting of settings) {
            result[setting.key] = SECRET_KEYS.includes(setting.key) && setting.isSecret
                ? maskSecret(setting.value)
                : setting.value
        }

        return NextResponse.json(result)
    } catch (error) {
        console.error('Error fetching billing settings:', error)
        return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
    }
}

// POST /api/billing - Update billing settings
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()

        for (const key of SETTING_KEYS) {
            if (body[key] !== undefined) {
                // Skip if masked value (unchanged)
                if (typeof body[key] === 'string' && body[key].includes('••••')) {
                    continue
                }

                await db.setting.upsert({
                    where: { key },
                    update: {
                        value: String(body[key]),
                        isSecret: SECRET_KEYS.includes(key),
                    },
                    create: {
                        key,
                        value: String(body[key]),
                        isSecret: SECRET_KEYS.includes(key),
                    },
                })
            }
        }

        return NextResponse.json({ success: true })
    } catch (error) {
        console.error('Error updating billing settings:', error)
        return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
    }
}
