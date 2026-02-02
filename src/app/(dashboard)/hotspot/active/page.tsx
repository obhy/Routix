'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import {
    Wifi,
    Users,
    RefreshCw,
    Search,
    Clock,
    LogOut,
    MoreHorizontal,
    Loader2,
    Router,
    Download,
    Upload,
    Activity,
    Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface ActiveUser {
    id: string
    name: string
    server: string
    profile: string
    macAddress: string
    ipAddress: string
    uptime: string
    bytesIn: string
    bytesOut: string
    routerName: string
    routerId: string
}

interface RouterOption {
    id: string
    name: string
}

// Format bytes to readable format
function formatBytes(bytes: string | number): string {
    const num = typeof bytes === 'string' ? parseInt(bytes) : bytes
    if (isNaN(num) || num === 0) return '0 B'

    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(num) / Math.log(k))

    return parseFloat((num / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// Format uptime
function formatUptime(uptime: string): string {
    if (!uptime || uptime === '0s') return 'Just now'

    const weeks = uptime.match(/(\d+)w/)?.[1]
    const days = uptime.match(/(\d+)d/)?.[1]
    const hours = uptime.match(/(\d+)h/)?.[1]
    const minutes = uptime.match(/(\d+)m/)?.[1]
    const seconds = uptime.match(/(\d+)s/)?.[1]

    const parts: string[] = []
    if (weeks) parts.push(`${weeks}w`)
    if (days) parts.push(`${days}d`)
    if (hours) parts.push(`${hours}h`)
    if (minutes) parts.push(`${minutes}m`)
    if (seconds && parts.length === 0) parts.push(`${seconds}s`)

    return parts.slice(0, 2).join(' ') || uptime
}

export default function HotspotActivePage() {
    const [users, setUsers] = useState<ActiveUser[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState<string>('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [disconnectingIds, setDisconnectingIds] = useState<Set<string>>(new Set())
    const [autoRefresh, setAutoRefresh] = useState(true)
    const [lastRefresh, setLastRefresh] = useState<Date>(new Date())
    const intervalRef = useRef<NodeJS.Timeout | null>(null)

    // Fetch routers
    const fetchRouters = useCallback(async () => {
        try {
            const response = await fetch('/api/routers')
            if (response.ok) {
                const data = await response.json()
                const hotspotRouters = data.filter((r: { hotspotEnabled: boolean }) => r.hotspotEnabled)
                setRouters(hotspotRouters.map((r: { id: string; name: string }) => ({
                    id: r.id,
                    name: r.name,
                })))
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [])

    // Fetch active users
    const fetchUsers = useCallback(async (silent = false) => {
        if (!silent) setIsRefreshing(true)

        try {
            const params = new URLSearchParams()
            if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
            params.set('type', 'active')

            const response = await fetch(`/api/hotspot/users?${params}`)
            if (response.ok) {
                const data = await response.json()
                setUsers(data.users || [])
                setLastRefresh(new Date())
            }
        } catch (error) {
            console.error('Error fetching users:', error)
        } finally {
            setIsLoading(false)
            setIsRefreshing(false)
        }
    }, [selectedRouter])

    useEffect(() => {
        fetchRouters()
    }, [fetchRouters])

    useEffect(() => {
        setIsLoading(true)
        fetchUsers()
    }, [fetchUsers, selectedRouter])

    // Auto-refresh every 10 seconds
    useEffect(() => {
        if (autoRefresh) {
            intervalRef.current = setInterval(() => {
                fetchUsers(true)
            }, 10000)
        }

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
            }
        }
    }, [autoRefresh, fetchUsers])

    const handleRefresh = () => {
        fetchUsers()
    }

    const [disconnectUser, setDisconnectUser] = useState<ActiveUser | null>(null)
    const [showDisconnectAllConfirm, setShowDisconnectAllConfirm] = useState(false)

    const handleDisconnect = async (user: ActiveUser) => {
        setDisconnectingIds(prev => new Set(prev).add(user.id))

        try {
            const response = await fetch('/api/hotspot/users', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: user.routerId,
                    userId: user.id,
                    isActive: true,
                }),
            })

            if (response.ok) {
                toast.success(`Disconnected ${user.name}`)
                setUsers(prev => prev.filter(u => u.id !== user.id))
            } else {
                toast.error('Failed to disconnect')
            }
        } catch (error) {
            toast.error('Failed to disconnect')
        } finally {
            setDisconnectingIds(prev => {
                const next = new Set(prev)
                next.delete(user.id)
                return next
            })
        }
        setDisconnectUser(null)
    }

    const handleDisconnectAll = async () => {
        for (const user of filteredUsers) {
            try {
                await fetch('/api/hotspot/users', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        routerId: user.routerId,
                        userId: user.id,
                        isActive: true,
                    }),
                })
            } catch (error) {
                console.error('Failed to disconnect:', user.name)
            }
        }

        toast.success('Disconnected all users')
        fetchUsers()
        setShowDisconnectAllConfirm(false)
    }

    // Filter
    const filteredUsers = users.filter(user =>
        user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.ipAddress.includes(searchQuery) ||
        user.macAddress.toLowerCase().includes(searchQuery.toLowerCase())
    )

    // Stats
    const totalBytesIn = users.reduce((sum, u) => sum + (parseInt(u.bytesIn) || 0), 0)
    const totalBytesOut = users.reduce((sum, u) => sum + (parseInt(u.bytesOut) || 0), 0)

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Activity className="h-8 w-8 text-green-500" />
                        Active Connections
                    </h1>
                    <p className="text-muted-foreground">
                        Real-time monitoring of online hotspot users
                    </p>
                </div>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <Switch
                            id="auto-refresh"
                            checked={autoRefresh}
                            onCheckedChange={setAutoRefresh}
                        />
                        <Label htmlFor="auto-refresh" className="text-sm">
                            Auto-refresh
                        </Label>
                    </div>
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                </div>
            </div>

            {/* Live Stats */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card className="border-green-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Online Now</CardTitle>
                        <div className="relative">
                            <Zap className="h-4 w-4 text-green-500" />
                            <div className="absolute inset-0 h-4 w-4 animate-ping opacity-50">
                                <Zap className="h-4 w-4 text-green-500" />
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-green-600">{users.length}</div>
                        <p className="text-xs text-muted-foreground">
                            Active connections
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Routers</CardTitle>
                        <Router className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{routers.length}</div>
                        <p className="text-xs text-muted-foreground">
                            Monitored
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Download</CardTitle>
                        <Download className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{formatBytes(totalBytesIn)}</div>
                        <p className="text-xs text-muted-foreground">
                            Total received
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Upload</CardTitle>
                        <Upload className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-600">{formatBytes(totalBytesOut)}</div>
                        <p className="text-xs text-muted-foreground">
                            Total sent
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters & Actions */}
            <div className="flex items-center justify-between">
                <div className="flex gap-4">
                    <div className="relative max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search by name, IP, or MAC..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 w-[300px]"
                        />
                    </div>
                    <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="All Routers" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Routers</SelectItem>
                            {routers.map((router) => (
                                <SelectItem key={router.id} value={router.id}>
                                    {router.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-4">
                    <span className="text-xs text-muted-foreground">
                        Last update: {lastRefresh.toLocaleTimeString()}
                    </span>
                    {filteredUsers.length > 0 && (
                        <Button variant="destructive" size="sm" onClick={() => setShowDisconnectAllConfirm(true)}>
                            <LogOut className="mr-2 h-4 w-4" />
                            Disconnect All
                        </Button>
                    )}
                </div>
            </div>

            {/* Active Users Table */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <div className="relative">
                            <div className="h-2.5 w-2.5 rounded-full bg-green-500" />
                            <div className="absolute inset-0 h-2.5 w-2.5 rounded-full bg-green-500 animate-ping opacity-75" />
                        </div>
                        Live Connections
                    </CardTitle>
                    <CardDescription>
                        {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''} currently online
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredUsers.length === 0 ? (
                        <div className="text-center py-12">
                            <Wifi className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-semibold">No active connections</h3>
                            <p className="text-muted-foreground">
                                {searchQuery ? 'No users match your search' : 'No hotspot users are currently connected'}
                            </p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>User</TableHead>
                                    <TableHead>IP Address</TableHead>
                                    <TableHead>MAC Address</TableHead>
                                    <TableHead>Profile</TableHead>
                                    <TableHead>Uptime</TableHead>
                                    <TableHead>Download</TableHead>
                                    <TableHead>Upload</TableHead>
                                    <TableHead>Router</TableHead>
                                    <TableHead className="w-[50px]"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredUsers.map((user) => (
                                    <TableRow key={`${user.routerId}-${user.id}`} className="group">
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <div className="relative">
                                                    <div className="h-2 w-2 rounded-full bg-green-500" />
                                                    <div className="absolute inset-0 h-2 w-2 rounded-full bg-green-500 animate-ping opacity-75" />
                                                </div>
                                                <span className="font-medium">{user.name}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="font-mono text-sm">
                                            {user.ipAddress}
                                        </TableCell>
                                        <TableCell className="font-mono text-sm text-muted-foreground">
                                            {user.macAddress}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline">{user.profile}</Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-1 text-sm">
                                                <Clock className="h-3 w-3 text-muted-foreground" />
                                                {formatUptime(user.uptime)}
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm font-medium text-green-600">
                                            ↓ {formatBytes(user.bytesIn)}
                                        </TableCell>
                                        <TableCell className="text-sm font-medium text-blue-600">
                                            ↑ {formatBytes(user.bytesOut)}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="secondary" className="text-xs">
                                                {user.routerName}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                                                onClick={() => setDisconnectUser(user)}
                                                disabled={disconnectingIds.has(user.id)}
                                            >
                                                {disconnectingIds.has(user.id) ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <LogOut className="h-4 w-4" />
                                                )}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            <ConfirmDialog
                open={!!disconnectUser}
                onOpenChange={(open) => !open && setDisconnectUser(null)}
                title="Disconnect User"
                description={`Are you sure you want to disconnect "${disconnectUser?.name}"?`}
                confirmText="Disconnect"
                variant="destructive"
                onConfirm={() => { if (disconnectUser) handleDisconnect(disconnectUser) }}
            />

            <ConfirmDialog
                open={showDisconnectAllConfirm}
                onOpenChange={setShowDisconnectAllConfirm}
                title="Disconnect All Users"
                description={`Are you sure you want to disconnect ALL ${filteredUsers.length} users?`}
                confirmText="Disconnect All"
                variant="destructive"
                onConfirm={handleDisconnectAll}
            />
        </div>
    )
}
