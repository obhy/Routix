'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import {
    Activity, Cpu, HardDrive, MemoryStick, Wifi, Network, Server, Monitor,
    RefreshCw, Users, Ticket, Clock, ThermometerSun, AlertCircle, CheckCircle,
    XCircle, ArrowUpRight, ArrowDownRight, Radio, ArrowLeft, Upload, Download,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

interface RouterOption {
    id: string
    name: string
}

interface RouterSummary {
    routerId: string
    routerName: string
    status: string
    cpuLoad: number
    memoryUsed: number
    uptime: string
    hotspotActive: number
    pppoeActive: number
}

interface MonitoringData {
    routers: RouterSummary[]
    totals: {
        routers: number
        online: number
        offline: number
        customers: number
        hotspotActive: number
        pppoeActive: number
        vouchersUnused: number
        vouchersActive: number
    }
    timestamp: string
}

interface InterfaceData {
    name: string
    type: string
    running: boolean
    txBytes: number
    rxBytes: number
}

interface RouterDetail {
    router: { id: string; name: string; ipAddress: string }
    system: {
        boardName: string
        version: string
        architecture: string
        uptime: string
        cpuLoad: number
        cpuCount: number
        cpuFrequency: number
        freeMemory: number
        totalMemory: number
        freeHdd: number
        totalHdd: number
    }
    health: { temperature: string | null; voltage: string | null }
    connections: { hotspotActive: number; pppoeActive: number; totalActive: number }
    interfaces: InterfaceData[]
    logs: Array<{ time: string; topics: string; message: string }>
    timestamp: string
}

interface TrafficSpeed {
    [interfaceName: string]: {
        txSpeed: number
        rxSpeed: number
    }
}

const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

const formatSpeed = (bytesPerSec: number) => {
    if (bytesPerSec === 0) return '0 bps'
    // Convert bytes to bits (1 byte = 8 bits)
    const bitsPerSec = bytesPerSec * 8
    const k = 1000 // Use 1000 for bits (not 1024)
    const sizes = ['bps', 'Kbps', 'Mbps', 'Gbps']
    const i = Math.floor(Math.log(bitsPerSec) / Math.log(k))
    return parseFloat((bitsPerSec / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

const formatUptime = (uptime: string) => {
    if (!uptime || uptime === '-') return '-'
    const match = uptime.match(/(?:(\d+)w)?(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/)
    if (!match) return uptime
    const [, w, d, h, m] = match
    const parts = []
    if (w) parts.push(`${w}w`)
    if (d) parts.push(`${d}d`)
    if (h) parts.push(`${h}h`)
    if (m && !w) parts.push(`${m}m`)
    return parts.join(' ') || '< 1m'
}

export default function MonitoringPage() {
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [data, setData] = useState<MonitoringData | null>(null)
    const [detail, setDetail] = useState<RouterDetail | null>(null)
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [autoRefresh, setAutoRefresh] = useState(true)
    const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
    const [trafficSpeeds, setTrafficSpeeds] = useState<TrafficSpeed>({})

    const prevInterfacesRef = useRef<InterfaceData[]>([])
    const lastFetchTimeRef = useRef<number>(Date.now())

    // Fetch router list separately for dropdown
    const fetchRouters = useCallback(async () => {
        try {
            const res = await fetch('/api/routers')
            if (res.ok) {
                const result = await res.json()
                setRouters(result.map((r: { id: string; name: string }) => ({ id: r.id, name: r.name })))
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [])

    // Fetch monitoring data
    const fetchData = useCallback(async () => {
        const now = Date.now()
        const timeDiff = (now - lastFetchTimeRef.current) / 1000 // seconds

        try {
            const url = selectedRouter !== 'all'
                ? `/api/monitoring?routerId=${selectedRouter}`
                : '/api/monitoring'
            const res = await fetch(url)
            if (res.ok) {
                const result = await res.json()
                if (selectedRouter !== 'all') {
                    // Calculate traffic speeds
                    if (result.interfaces && prevInterfacesRef.current.length > 0 && timeDiff > 0) {
                        const newSpeeds: TrafficSpeed = {}
                        result.interfaces.forEach((iface: InterfaceData) => {
                            const prev = prevInterfacesRef.current.find(p => p.name === iface.name)
                            if (prev) {
                                const txDiff = Math.max(0, iface.txBytes - prev.txBytes)
                                const rxDiff = Math.max(0, iface.rxBytes - prev.rxBytes)
                                newSpeeds[iface.name] = {
                                    txSpeed: Math.round(txDiff / timeDiff),
                                    rxSpeed: Math.round(rxDiff / timeDiff),
                                }
                            } else {
                                newSpeeds[iface.name] = { txSpeed: 0, rxSpeed: 0 }
                            }
                        })
                        setTrafficSpeeds(newSpeeds)
                    }
                    prevInterfacesRef.current = result.interfaces || []
                    setDetail(result)
                    setData(null)
                } else {
                    setData(result)
                    setDetail(null)
                    prevInterfacesRef.current = []
                    setTrafficSpeeds({})
                }
                setLastUpdate(new Date())
            }
        } catch (error) {
            console.error('Error fetching monitoring data:', error)
        } finally {
            setIsLoading(false)
            setIsRefreshing(false)
            lastFetchTimeRef.current = now
        }
    }, [selectedRouter])

    useEffect(() => {
        fetchRouters()
    }, [fetchRouters])

    useEffect(() => {
        setIsLoading(true)
        prevInterfacesRef.current = []
        setTrafficSpeeds({})
        fetchData()
    }, [fetchData])

    // Auto refresh every 3 seconds for better speed accuracy
    useEffect(() => {
        if (!autoRefresh) return
        const interval = setInterval(() => {
            fetchData()
        }, 3000)
        return () => clearInterval(interval)
    }, [autoRefresh, fetchData])

    const handleRefresh = () => {
        setIsRefreshing(true)
        fetchData()
    }

    const handleBackToOverview = () => {
        setSelectedRouter('all')
        prevInterfacesRef.current = []
        setTrafficSpeeds({})
    }

    const getStatusColor = (value: number) => {
        if (value > 80) return 'text-red-500'
        if (value > 50) return 'text-amber-500'
        return 'text-green-500'
    }

    const getProgressColor = (value: number) => {
        if (value > 80) return 'bg-red-500'
        if (value > 50) return 'bg-amber-500'
        return 'bg-green-500'
    }

    // Calculate total traffic speed
    const totalTxSpeed = Object.values(trafficSpeeds).reduce((sum, s) => sum + s.txSpeed, 0)
    const totalRxSpeed = Object.values(trafficSpeeds).reduce((sum, s) => sum + s.rxSpeed, 0)

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                        <div className="relative">
                            <Monitor className="h-8 w-8" />
                            <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${autoRefresh ? 'bg-green-400' : 'bg-gray-400'} opacity-75`}></span>
                                <span className={`relative inline-flex rounded-full h-3 w-3 ${autoRefresh ? 'bg-green-500' : 'bg-gray-500'}`}></span>
                            </span>
                        </div>
                        Network Monitoring
                    </h1>
                    <p className="text-muted-foreground flex items-center gap-2">
                        Real-time system and network monitoring
                        {lastUpdate && (
                            <span className="text-xs">
                                • Updated {lastUpdate.toLocaleTimeString('id-ID')}
                            </span>
                        )}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    {selectedRouter !== 'all' && (
                        <Button variant="outline" onClick={handleBackToOverview}>
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Overview
                        </Button>
                    )}
                    <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                        <SelectTrigger className="w-[200px]">
                            <SelectValue placeholder="All Routers" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Routers (Overview)</SelectItem>
                            {routers.map(r => (
                                <SelectItem key={r.id} value={r.id}>
                                    {r.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        variant={autoRefresh ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setAutoRefresh(!autoRefresh)}
                        className="gap-2"
                    >
                        <Radio className={`h-4 w-4 ${autoRefresh ? 'animate-pulse' : ''}`} />
                        {autoRefresh ? 'Live' : 'Paused'}
                    </Button>
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                </div>
            </div>

            {isLoading ? (
                <div className="flex items-center justify-center py-24">
                    <div className="text-center">
                        <div className="relative inline-flex">
                            <div className="w-16 h-16 rounded-full border-4 border-muted animate-spin border-t-primary"></div>
                            <Activity className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-primary" />
                        </div>
                        <p className="mt-4 text-muted-foreground">Connecting to routers...</p>
                    </div>
                </div>
            ) : selectedRouter === 'all' && data ? (
                <>
                    {/* Overview Stats */}
                    <div className="grid gap-4 md:grid-cols-4 lg:grid-cols-8">
                        <Card className="col-span-2 bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Routers</CardTitle>
                                <Server className="h-4 w-4 text-blue-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data.totals.routers}</div>
                                <div className="flex items-center gap-4 mt-2 text-sm">
                                    <span className="flex items-center gap-1 text-green-500">
                                        <CheckCircle className="h-3 w-3" /> {data.totals.online} online
                                    </span>
                                    {data.totals.offline > 0 && (
                                        <span className="flex items-center gap-1 text-red-500">
                                            <XCircle className="h-3 w-3" /> {data.totals.offline} offline
                                        </span>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="col-span-2 bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Active Connections</CardTitle>
                                <Users className="h-4 w-4 text-emerald-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data.totals.hotspotActive + data.totals.pppoeActive}</div>
                                <div className="flex items-center gap-4 mt-2 text-sm">
                                    <span className="flex items-center gap-1 text-orange-500">
                                        <Wifi className="h-3 w-3" /> {data.totals.hotspotActive} hotspot
                                    </span>
                                    <span className="flex items-center gap-1 text-blue-500">
                                        <Network className="h-3 w-3" /> {data.totals.pppoeActive} pppoe
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="col-span-2">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Customers</CardTitle>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data.totals.customers}</div>
                                <p className="text-xs text-muted-foreground mt-2">Total registered</p>
                            </CardContent>
                        </Card>

                        <Card className="col-span-2">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Vouchers</CardTitle>
                                <Ticket className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-3xl font-bold">{data.totals.vouchersUnused}</div>
                                <p className="text-xs text-muted-foreground mt-2">
                                    Unused • {data.totals.vouchersActive} active
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Router Cards */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {data.routers.map((router, idx) => (
                            <Card
                                key={router.routerId}
                                className={`relative overflow-hidden transition-all duration-300 hover:shadow-lg hover:scale-[1.02] cursor-pointer ${router.status === 'offline' ? 'opacity-60' : ''
                                    }`}
                                style={{ animationDelay: `${idx * 100}ms` }}
                                onClick={() => setSelectedRouter(router.routerId)}
                            >
                                <div className={`absolute top-0 left-0 right-0 h-1 ${router.status === 'online' ? 'bg-green-500' : 'bg-red-500'
                                    }`} />

                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="flex items-center gap-2">
                                            <Server className="h-5 w-5" />
                                            {router.routerName}
                                        </CardTitle>
                                        <Badge variant={router.status === 'online' ? 'default' : 'destructive'}>
                                            {router.status}
                                        </Badge>
                                    </div>
                                    <CardDescription className="flex items-center gap-2">
                                        <Clock className="h-3 w-3" />
                                        Uptime: {formatUptime(router.uptime)}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* CPU */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="flex items-center gap-2">
                                                <Cpu className="h-4 w-4" /> CPU
                                            </span>
                                            <span className={`font-medium ${getStatusColor(router.cpuLoad)}`}>
                                                {router.cpuLoad}%
                                            </span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <div
                                                className={`h-full transition-all duration-500 ${getProgressColor(router.cpuLoad)}`}
                                                style={{ width: `${router.cpuLoad}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Memory */}
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="flex items-center gap-2">
                                                <MemoryStick className="h-4 w-4" /> Memory
                                            </span>
                                            <span className={`font-medium ${getStatusColor(router.memoryUsed)}`}>
                                                {router.memoryUsed}%
                                            </span>
                                        </div>
                                        <div className="h-2 bg-muted rounded-full overflow-hidden">
                                            <div
                                                className={`h-full transition-all duration-500 ${getProgressColor(router.memoryUsed)}`}
                                                style={{ width: `${router.memoryUsed}%` }}
                                            />
                                        </div>
                                    </div>

                                    {/* Active Users */}
                                    <div className="flex items-center justify-between pt-2 border-t">
                                        <div className="flex items-center gap-4 text-sm">
                                            <span className="flex items-center gap-1 text-orange-500">
                                                <Wifi className="h-3 w-3" /> {router.hotspotActive}
                                            </span>
                                            <span className="flex items-center gap-1 text-blue-500">
                                                <Network className="h-3 w-3" /> {router.pppoeActive}
                                            </span>
                                        </div>
                                        <Button variant="ghost" size="sm" className="text-xs">
                                            Details <ArrowUpRight className="h-3 w-3 ml-1" />
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </>
            ) : detail ? (
                <>
                    {/* Router Detail View */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        {/* System Info */}
                        <Card className="lg:col-span-2">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Server className="h-5 w-5" />
                                    {detail.router.name}
                                </CardTitle>
                                <CardDescription>
                                    {detail.system.boardName} • {detail.router.ipAddress}
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-sm text-muted-foreground">RouterOS Version</p>
                                        <p className="font-medium">{detail.system.version}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Architecture</p>
                                        <p className="font-medium">{detail.system.architecture}</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">CPU</p>
                                        <p className="font-medium">{detail.system.cpuCount} core @ {detail.system.cpuFrequency}MHz</p>
                                    </div>
                                    <div>
                                        <p className="text-sm text-muted-foreground">Uptime</p>
                                        <p className="font-medium flex items-center gap-1">
                                            <Clock className="h-4 w-4 text-muted-foreground" />
                                            {formatUptime(detail.system.uptime)}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Connections */}
                        <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium">Active Connections</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-4xl font-bold text-emerald-600">{detail.connections.totalActive}</div>
                                <div className="flex items-center gap-4 mt-3 text-sm">
                                    <span className="flex items-center gap-1 text-orange-500">
                                        <Wifi className="h-4 w-4" /> {detail.connections.hotspotActive}
                                    </span>
                                    <span className="flex items-center gap-1 text-blue-500">
                                        <Network className="h-4 w-4" /> {detail.connections.pppoeActive}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Health */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <ThermometerSun className="h-4 w-4" /> Health
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {detail.health.temperature ? (
                                    <div className="text-4xl font-bold">{detail.health.temperature}°C</div>
                                ) : (
                                    <div className="text-2xl font-medium text-muted-foreground">N/A</div>
                                )}
                                {detail.health.voltage && (
                                    <p className="text-sm text-muted-foreground mt-2">
                                        Voltage: {detail.health.voltage}V
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Live Traffic Speed */}
                    <div className="grid gap-4 md:grid-cols-2">
                        <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <Upload className="h-4 w-4 text-green-500" /> Upload Speed
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center gap-3">
                                    <div className="text-4xl font-bold text-green-500">
                                        {formatSpeed(totalTxSpeed)}
                                    </div>
                                    {totalTxSpeed > 0 && (
                                        <div className="flex gap-0.5">
                                            {[...Array(5)].map((_, i) => (
                                                <div
                                                    key={i}
                                                    className="w-1.5 bg-green-500 rounded-full animate-pulse"
                                                    style={{
                                                        height: `${8 + i * 4}px`,
                                                        animationDelay: `${i * 100}ms`,
                                                        opacity: totalTxSpeed > (i + 1) * 100000 ? 1 : 0.3,
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                    Total: {formatBytes(detail.interfaces.reduce((sum, i) => sum + i.txBytes, 0))}
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <Download className="h-4 w-4 text-blue-500" /> Download Speed
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center gap-3">
                                    <div className="text-4xl font-bold text-blue-500">
                                        {formatSpeed(totalRxSpeed)}
                                    </div>
                                    {totalRxSpeed > 0 && (
                                        <div className="flex gap-0.5">
                                            {[...Array(5)].map((_, i) => (
                                                <div
                                                    key={i}
                                                    className="w-1.5 bg-blue-500 rounded-full animate-pulse"
                                                    style={{
                                                        height: `${8 + i * 4}px`,
                                                        animationDelay: `${i * 100}ms`,
                                                        opacity: totalRxSpeed > (i + 1) * 100000 ? 1 : 0.3,
                                                    }}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                    Total: {formatBytes(detail.interfaces.reduce((sum, i) => sum + i.rxBytes, 0))}
                                </p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Resources */}
                    <div className="grid gap-4 md:grid-cols-3">
                        {/* CPU */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <Cpu className="h-4 w-4" /> CPU Usage
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="relative flex items-center justify-center">
                                    <svg className="w-32 h-32 transform -rotate-90">
                                        <circle
                                            cx="64" cy="64" r="56"
                                            stroke="currentColor"
                                            strokeWidth="12"
                                            fill="none"
                                            className="text-muted"
                                        />
                                        <circle
                                            cx="64" cy="64" r="56"
                                            stroke="currentColor"
                                            strokeWidth="12"
                                            fill="none"
                                            strokeDasharray={`${detail.system.cpuLoad * 3.52} 352`}
                                            className={getStatusColor(detail.system.cpuLoad)}
                                            style={{ transition: 'stroke-dasharray 0.5s ease' }}
                                        />
                                    </svg>
                                    <div className="absolute text-center">
                                        <div className={`text-3xl font-bold ${getStatusColor(detail.system.cpuLoad)}`}>
                                            {detail.system.cpuLoad}%
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Memory */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <MemoryStick className="h-4 w-4" /> Memory
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span>Used</span>
                                        <span className="font-medium">
                                            {formatBytes(detail.system.totalMemory - detail.system.freeMemory)}
                                        </span>
                                    </div>
                                    <div className="h-4 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className={`h-full transition-all duration-500 ${getProgressColor(
                                                Math.round(((detail.system.totalMemory - detail.system.freeMemory) / detail.system.totalMemory) * 100)
                                            )}`}
                                            style={{
                                                width: `${((detail.system.totalMemory - detail.system.freeMemory) / detail.system.totalMemory) * 100}%`
                                            }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-xs text-muted-foreground">
                                        <span>Free: {formatBytes(detail.system.freeMemory)}</span>
                                        <span>Total: {formatBytes(detail.system.totalMemory)}</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Storage */}
                        <Card>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-sm font-medium flex items-center gap-2">
                                    <HardDrive className="h-4 w-4" /> Storage
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span>Used</span>
                                        <span className="font-medium">
                                            {formatBytes(detail.system.totalHdd - detail.system.freeHdd)}
                                        </span>
                                    </div>
                                    <div className="h-4 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 transition-all duration-500"
                                            style={{
                                                width: `${((detail.system.totalHdd - detail.system.freeHdd) / detail.system.totalHdd) * 100}%`
                                            }}
                                        />
                                    </div>
                                    <div className="flex justify-between text-xs text-muted-foreground">
                                        <span>Free: {formatBytes(detail.system.freeHdd)}</span>
                                        <span>Total: {formatBytes(detail.system.totalHdd)}</span>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Interfaces & Logs */}
                    <div className="grid gap-4 md:grid-cols-2">
                        {/* Interfaces with Live Speed */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Network className="h-5 w-5" /> Network Interfaces
                                </CardTitle>
                                <CardDescription>Real-time traffic per interface</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {detail.interfaces.map((iface, idx) => {
                                        const speed = trafficSpeeds[iface.name] || { txSpeed: 0, rxSpeed: 0 }
                                        return (
                                            <div
                                                key={iface.name}
                                                className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                                                style={{ animationDelay: `${idx * 50}ms` }}
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`p-2 rounded-lg ${iface.running ? 'bg-green-500/10 text-green-500' : 'bg-muted text-muted-foreground'}`}>
                                                            <Network className="h-4 w-4" />
                                                        </div>
                                                        <div>
                                                            <p className="font-medium">{iface.name}</p>
                                                            <p className="text-xs text-muted-foreground">{iface.type}</p>
                                                        </div>
                                                    </div>
                                                    <Badge variant={iface.running ? 'default' : 'secondary'}>
                                                        {iface.running ? 'UP' : 'DOWN'}
                                                    </Badge>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 text-sm">
                                                    <div className="flex items-center justify-between p-2 rounded bg-green-500/10">
                                                        <span className="flex items-center gap-1 text-green-500">
                                                            <ArrowUpRight className="h-3 w-3" /> TX
                                                        </span>
                                                        <div className="text-right">
                                                            <div className="font-medium text-green-500">{formatSpeed(speed.txSpeed)}</div>
                                                            <div className="text-xs text-muted-foreground">{formatBytes(iface.txBytes)}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center justify-between p-2 rounded bg-blue-500/10">
                                                        <span className="flex items-center gap-1 text-blue-500">
                                                            <ArrowDownRight className="h-3 w-3" /> RX
                                                        </span>
                                                        <div className="text-right">
                                                            <div className="font-medium text-blue-500">{formatSpeed(speed.rxSpeed)}</div>
                                                            <div className="text-xs text-muted-foreground">{formatBytes(iface.rxBytes)}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Logs */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <AlertCircle className="h-5 w-5" /> System Logs
                                </CardTitle>
                                <CardDescription>Recent error logs</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                    {detail.logs.length === 0 ? (
                                        <div className="text-center py-8 text-muted-foreground">
                                            <CheckCircle className="mx-auto h-8 w-8 text-green-500 mb-2" />
                                            <p>No errors found</p>
                                        </div>
                                    ) : (
                                        detail.logs.map((log, idx) => (
                                            <div
                                                key={idx}
                                                className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-sm"
                                            >
                                                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                                                    <Clock className="h-3 w-3" />
                                                    {log.time}
                                                </div>
                                                <p className="text-foreground">{log.message}</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </>
            ) : (
                <div className="flex items-center justify-center py-24">
                    <div className="text-center">
                        <Server className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <h3 className="text-lg font-semibold">No routers found</h3>
                        <p className="text-muted-foreground">Add a router to start monitoring</p>
                    </div>
                </div>
            )}
        </div>
    )
}
