'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
    Users, Wifi, Network, DollarSign, Activity, Server, TrendingUp, Clock,
    Ticket, CreditCard, ArrowUpRight, ArrowDownRight, Cpu, MemoryStick,
    Zap, CheckCircle, XCircle, AlertTriangle, BarChart3, Globe, Play,
    ChevronRight, Sparkles, Signal, Router
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'

interface DashboardData {
    stats: {
        totalCustomers: number
        activeCustomers: number
        isolatedCustomers: number
        totalVouchers: number
        unusedVouchers: number
        activeConnections: number
        hotspotActive: number
        pppoeActive: number
        todayRevenue: number
        monthRevenue: number
    }
    routers: Array<{
        id: string
        name: string
        status: string
        cpuLoad: number
        memoryUsed: number
        uptime: string
        hotspotActive: number
        pppoeActive: number
    }>
}

const formatCurrency = (amount: number) => {
    if (amount >= 1000000) {
        return `Rp ${(amount / 1000000).toFixed(1)}M`
    }
    if (amount >= 1000) {
        return `Rp ${(amount / 1000).toFixed(0)}K`
    }
    return `Rp ${amount}`
}

const formatUptime = (uptime: string) => {
    if (!uptime || uptime === '-') return '-'
    const match = uptime.match(/(?:(\d+)w)?(?:(\d+)d)?(?:(\d+)h)?/)
    if (!match) return uptime
    const [, w, d, h] = match
    const parts = []
    if (w) parts.push(`${w}w`)
    if (d) parts.push(`${d}d`)
    if (h) parts.push(`${h}h`)
    return parts.slice(0, 2).join(' ') || '< 1h'
}

export default function DashboardPage() {
    const [data, setData] = useState<DashboardData | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [currentTime, setCurrentTime] = useState(new Date())

    const fetchData = useCallback(async () => {
        try {
            // Fetch stats from multiple endpoints
            const [monitoringRes, customersRes, vouchersRes, paymentsRes] = await Promise.all([
                fetch('/api/monitoring'),
                fetch('/api/customers'),
                fetch('/api/vouchers'),
                fetch('/api/billing/transactions'),
            ])

            const monitoring = monitoringRes.ok ? await monitoringRes.json() : null
            const customersData = customersRes.ok ? await customersRes.json() : { customers: [] }
            const vouchers = vouchersRes.ok ? await vouchersRes.json() : { vouchers: [] }
            const payments = paymentsRes.ok ? await paymentsRes.json() : null

            // Handle both array and object response formats
            const customersList = Array.isArray(customersData) ? customersData : (customersData.customers || [])
            const activeCustomers = customersList.filter((c: { status: string }) => c.status === 'ACTIVE').length
            const isolatedCustomers = customersList.filter((c: { status: string }) => c.status === 'ISOLATED').length
            const unusedVouchers = vouchers.vouchers?.filter((v: { status: string }) => v.status === 'UNUSED').length || 0

            setData({
                stats: {
                    totalCustomers: customersList.length,
                    activeCustomers,
                    isolatedCustomers,
                    totalVouchers: vouchers.vouchers?.length || 0,
                    unusedVouchers,
                    activeConnections: monitoring?.totals?.hotspotActive + monitoring?.totals?.pppoeActive || 0,
                    hotspotActive: monitoring?.totals?.hotspotActive || 0,
                    pppoeActive: monitoring?.totals?.pppoeActive || 0,
                    todayRevenue: payments?.stats?.today?.amount || 0,
                    monthRevenue: payments?.stats?.byStatus?.find((s: { status: string }) => s.status === 'SUCCESS')?._sum?.amount || 0,
                },
                routers: monitoring?.routers || [],
            })
        } catch (error) {
            console.error('Error fetching dashboard data:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchData()
        const interval = setInterval(fetchData, 10000) // Refresh every 10s
        return () => clearInterval(interval)
    }, [fetchData])

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000)
        return () => clearInterval(timer)
    }, [])

    const getProgressColor = (value: number) => {
        if (value > 80) return 'bg-red-500'
        if (value > 50) return 'bg-amber-500'
        return 'bg-green-500'
    }

    const onlineRouters = data?.routers.filter(r => r.status === 'online').length || 0
    const totalRouters = data?.routers.length || 0

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text">
                        Dashboard
                    </h1>
                    <p className="text-muted-foreground mt-1 flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                        </span>
                        Network Management Overview
                    </p>
                </div>
                <div className="text-right">
                    <div className="text-3xl font-mono font-bold tabular-nums">
                        {currentTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {currentTime.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}
                    </p>
                </div>
            </div>

            {isLoading ? (
                <div className="grid gap-4 md:grid-cols-4">
                    {[...Array(8)].map((_, i) => (
                        <Card key={i} className="animate-pulse">
                            <CardHeader className="pb-2">
                                <div className="h-4 bg-muted rounded w-1/2"></div>
                            </CardHeader>
                            <CardContent>
                                <div className="h-8 bg-muted rounded w-1/3 mb-2"></div>
                                <div className="h-3 bg-muted rounded w-2/3"></div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            ) : (
                <>
                    {/* Main Stats Grid */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        {/* Routers Status */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Routers</CardTitle>
                                <Server className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{onlineRouters}/{totalRouters}</div>
                                <div className="flex items-center gap-2 mt-2">
                                    {onlineRouters === totalRouters ? (
                                        <Badge variant="outline" className="text-green-600">
                                            <CheckCircle className="w-3 h-3 mr-1" /> All Online
                                        </Badge>
                                    ) : (
                                        <Badge variant="outline" className="text-amber-600">
                                            <AlertTriangle className="w-3 h-3 mr-1" /> {totalRouters - onlineRouters} Offline
                                        </Badge>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Active Connections */}
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Active Now</CardTitle>
                                <Signal className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data?.stats.activeConnections}</div>
                                <div className="flex items-center gap-3 mt-2 text-sm text-muted-foreground">
                                    <span className="flex items-center gap-1">
                                        <Wifi className="h-3 w-3" /> {data?.stats.hotspotActive} Hotspot
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Network className="h-3 w-3" /> {data?.stats.pppoeActive} PPPoE
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Customers */}
                        <Card className="relative overflow-hidden">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Customers</CardTitle>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data?.stats.totalCustomers}</div>
                                <div className="flex items-center gap-3 mt-2 text-sm">
                                    <span className="flex items-center gap-1 text-green-500">
                                        <CheckCircle className="h-3 w-3" /> {data?.stats.activeCustomers} active
                                    </span>
                                    {data?.stats.isolatedCustomers ? (
                                        <span className="flex items-center gap-1 text-red-500">
                                            <XCircle className="h-3 w-3" /> {data?.stats.isolatedCustomers}
                                        </span>
                                    ) : null}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Vouchers */}
                        <Card className="relative overflow-hidden">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Vouchers</CardTitle>
                                <Ticket className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data?.stats.unusedVouchers}</div>
                                <p className="text-sm text-muted-foreground mt-2">
                                    Available • {data?.stats.totalVouchers} total
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Revenue & Quick Actions */}
                    <div className="grid gap-4 lg:grid-cols-3">
                        {/* Revenue Card */}
                        <Card className="lg:col-span-1">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <DollarSign className="h-5 w-5 text-muted-foreground" />
                                    Revenue
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <p className="text-sm text-muted-foreground">Today</p>
                                    <p className="text-3xl font-bold">{formatCurrency(data?.stats.todayRevenue || 0)}</p>
                                </div>
                                <div className="pt-4 border-t">
                                    <p className="text-sm text-muted-foreground">This Month</p>
                                    <p className="text-xl font-semibold">{formatCurrency(data?.stats.monthRevenue || 0)}</p>
                                </div>
                                <Button asChild variant="outline" className="w-full mt-4">
                                    <Link href="/dashboard/billing">
                                        View Transactions <ChevronRight className="h-4 w-4 ml-1" />
                                    </Link>
                                </Button>
                            </CardContent>
                        </Card>

                        {/* Quick Actions */}
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Zap className="h-5 w-5 text-amber-500" />
                                    Quick Actions
                                </CardTitle>
                                <CardDescription>Common tasks at your fingertips</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    <Button asChild variant="outline" className="h-auto py-4 flex-col gap-2 hover:bg-primary/5 hover:border-primary/30 transition-all">
                                        <Link href="/dashboard/vouchers">
                                            <Ticket className="h-5 w-5 text-amber-500" />
                                            <span className="text-xs">Generate Vouchers</span>
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="h-auto py-4 flex-col gap-2 hover:bg-primary/5 hover:border-primary/30 transition-all">
                                        <Link href="/dashboard/customers">
                                            <Users className="h-5 w-5 text-blue-500" />
                                            <span className="text-xs">Add Customer</span>
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="h-auto py-4 flex-col gap-2 hover:bg-primary/5 hover:border-primary/30 transition-all">
                                        <Link href="/dashboard/monitoring">
                                            <BarChart3 className="h-5 w-5 text-emerald-500" />
                                            <span className="text-xs">Live Monitoring</span>
                                        </Link>
                                    </Button>
                                    <Button asChild variant="outline" className="h-auto py-4 flex-col gap-2 hover:bg-primary/5 hover:border-primary/30 transition-all">
                                        <Link href="/dashboard/customers/isolated">
                                            <AlertTriangle className="h-5 w-5 text-red-500" />
                                            <span className="text-xs">Isolated Users</span>
                                        </Link>
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>


                </>
            )}
        </div>
    )
}
