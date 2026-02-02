import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// GET /api/billing/transactions - Get transactions list
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const gateway = searchParams.get('gateway')
    const status = searchParams.get('status')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    try {
        const where: Record<string, unknown> = {}

        if (gateway && gateway !== 'all') {
            where.gateway = gateway
        }
        if (status && status !== 'all') {
            where.status = status
        }

        const [payments, total] = await Promise.all([
            db.payment.findMany({
                where,
                include: {
                    customer: {
                        select: { name: true, username: true, phone: true }
                    }
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
            }),
            db.payment.count({ where })
        ])

        // Get stats
        const [stats] = await Promise.all([
            db.payment.groupBy({
                by: ['status'],
                _sum: { amount: true },
                _count: { _all: true }
            })
        ])

        // Today's payments
        const today = new Date()
        today.setHours(0, 0, 0, 0)
        const todayPayments = await db.payment.aggregate({
            where: {
                status: 'SUCCESS',
                paidAt: { gte: today }
            },
            _sum: { amount: true },
            _count: { _all: true }
        })

        return NextResponse.json({
            payments,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            },
            stats: {
                byStatus: stats,
                today: {
                    count: todayPayments._count._all,
                    amount: todayPayments._sum.amount || 0
                }
            }
        })
    } catch (error) {
        console.error('Error fetching transactions:', error)
        return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 })
    }
}
