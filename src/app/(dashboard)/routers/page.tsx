'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Plus,
    Router,
    MoreHorizontal,
    Wifi,
    Network,
    Cpu,
    MemoryStick,
    CheckCircle,
    XCircle,
    RefreshCw,
    Pencil,
    Trash,
    Power,
    Loader2,
    Eye,
    EyeOff,
    Users,
    Ticket,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface RouterData {
    id: string
    name: string
    ipAddress: string
    apiPort: number
    useSSL: boolean
    username: string
    hotspotEnabled: boolean
    pppoeEnabled: boolean
    isOnline: boolean
    cpuUsage: number | null
    memoryUsage: number | null
    uptime: string | null
    routerVersion: string | null
    _count?: {
        customers: number
        vouchers: number
    }
}

// Format MikroTik uptime (e.g., "4w4d14m51s") to readable format
function formatUptime(uptime: string | null): string {
    if (!uptime) return '-'

    // Parse the uptime string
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
    // Skip seconds for cleaner display unless it's the only value
    if (seconds && parts.length === 0) parts.push(`${seconds}s`)

    // Format nicely
    if (parts.length === 0) return uptime

    // Convert to readable
    const readable: string[] = []
    if (weeks) readable.push(`${weeks} week${parseInt(weeks) > 1 ? 's' : ''}`)
    if (days) readable.push(`${days} day${parseInt(days) > 1 ? 's' : ''}`)
    if (hours) readable.push(`${hours}h`)
    if (minutes && !weeks) readable.push(`${minutes}m`) // Skip minutes if weeks present

    return readable.join(' ') || uptime
}

function RouterCard({ router, onEdit, onDelete, onRefresh, isRefreshing }: {
    router: RouterData
    onEdit: () => void
    onDelete: () => void
    onRefresh: () => void
    isRefreshing: boolean
}) {
    return (
        <Card className={`relative overflow-hidden transition-all duration-300 hover:shadow-lg ${router.isOnline
            ? 'border-green-500/20 hover:border-green-500/40'
            : 'border-red-500/20 hover:border-red-500/40'
            }`}>
            {/* Animated status indicator bar at top */}
            <div className={`absolute top-0 left-0 right-0 h-1 ${router.isOnline
                ? 'bg-gradient-to-r from-green-500 via-emerald-400 to-green-500 animate-pulse'
                : 'bg-gradient-to-r from-red-500 via-red-400 to-red-500'
                }`} />

            <CardHeader className="pb-3 pt-4">
                <div className="flex items-start justify-between">
                    <div className="space-y-1">
                        <CardTitle className="flex items-center gap-2">
                            {/* Animated status dot */}
                            <div className="relative">
                                <div className={`h-3 w-3 rounded-full ${router.isOnline ? 'bg-green-500' : 'bg-red-500'
                                    }`} />
                                {router.isOnline && (
                                    <div className="absolute inset-0 h-3 w-3 rounded-full bg-green-500 animate-ping opacity-75" />
                                )}
                            </div>
                            {router.name}
                        </CardTitle>
                        <CardDescription className="font-mono text-xs">
                            {router.ipAddress}:{router.apiPort}
                            {router.useSSL && ' (SSL)'}
                        </CardDescription>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={onRefresh} disabled={isRefreshing}>
                                <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                                Refresh Status
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={onEdit}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={onDelete} className="text-destructive">
                                <Trash className="mr-2 h-4 w-4" />
                                Delete
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Status Badge & Version */}
                <div className="flex items-center gap-2 flex-wrap">
                    <Badge
                        variant={router.isOnline ? 'default' : 'destructive'}
                        className={`gap-1 ${router.isOnline ? 'bg-green-500 hover:bg-green-600' : ''}`}
                    >
                        {router.isOnline ? (
                            <CheckCircle className="h-3 w-3" />
                        ) : (
                            <XCircle className="h-3 w-3" />
                        )}
                        {router.isOnline ? 'Online' : 'Offline'}
                    </Badge>
                    {router.routerVersion && (
                        <Badge variant="outline" className="text-xs font-mono">
                            RouterOS {router.routerVersion}
                        </Badge>
                    )}
                </div>

                {/* Services */}
                <div className="flex gap-2">
                    {router.hotspotEnabled && (
                        <Badge variant="secondary" className="gap-1">
                            <Wifi className="h-3 w-3" />
                            Hotspot
                        </Badge>
                    )}
                    {router.pppoeEnabled && (
                        <Badge variant="secondary" className="gap-1">
                            <Network className="h-3 w-3" />
                            PPPoE
                        </Badge>
                    )}
                </div>

                {/* Stats with Progress Bars (only show when online) */}
                {router.isOnline && (
                    <div className="space-y-3 pt-2 border-t">
                        {/* CPU Usage */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <Cpu className="h-3 w-3" />
                                    CPU
                                </span>
                                <span className="font-medium">{router.cpuUsage ?? 0}%</span>
                            </div>
                            <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-500 ${(router.cpuUsage ?? 0) > 80
                                        ? 'bg-red-500'
                                        : (router.cpuUsage ?? 0) > 50
                                            ? 'bg-yellow-500'
                                            : 'bg-green-500'
                                        }`}
                                    style={{ width: `${router.cpuUsage ?? 0}%` }}
                                />
                            </div>
                        </div>

                        {/* Memory Usage */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <MemoryStick className="h-3 w-3" />
                                    RAM
                                </span>
                                <span className="font-medium">{router.memoryUsage ?? 0}%</span>
                            </div>
                            <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full transition-all duration-500 ${(router.memoryUsage ?? 0) > 80
                                        ? 'bg-red-500'
                                        : (router.memoryUsage ?? 0) > 50
                                            ? 'bg-yellow-500'
                                            : 'bg-blue-500'
                                        }`}
                                    style={{ width: `${router.memoryUsage ?? 0}%` }}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Uptime */}
                {router.isOnline && router.uptime && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-md px-2 py-1.5">
                        <Power className="h-3 w-3" />
                        <span>Uptime: <span className="font-medium text-foreground">{formatUptime(router.uptime)}</span></span>
                    </div>
                )}

                {/* Offline message */}
                {!router.isOnline && (
                    <div className="flex items-center gap-2 text-xs text-red-500 bg-red-500/10 rounded-md px-2 py-1.5">
                        <XCircle className="h-3 w-3" />
                        <span>Unable to connect. Check router or network.</span>
                    </div>
                )}

                {/* Stats counts */}
                {router._count && (
                    <div className="flex gap-4 text-xs text-muted-foreground pt-2 border-t">
                        <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {router._count.customers} customers
                        </span>
                        <span className="flex items-center gap-1">
                            <Ticket className="h-3 w-3" />
                            {router._count.vouchers} vouchers
                        </span>
                    </div>
                )}
            </CardContent>
        </Card>
    )
}

function AddRouterDialog({
    open,
    onOpenChange,
    onSave,
    isSaving
}: {
    open: boolean
    onOpenChange: (open: boolean) => void
    onSave: (data: {
        name: string
        ipAddress: string
        apiPort: number
        useSSL: boolean
        username: string
        password: string
        hotspotEnabled: boolean
        pppoeEnabled: boolean
    }) => void
    isSaving: boolean
}) {
    const [formData, setFormData] = useState({
        name: '',
        ipAddress: '',
        apiPort: 8728,
        useSSL: false,
        username: 'admin',
        password: '',
        hotspotEnabled: true,
        pppoeEnabled: false,
    })
    const [isTesting, setIsTesting] = useState(false)
    const [showPassword, setShowPassword] = useState(false)

    const handleTest = async () => {
        if (!formData.ipAddress || !formData.password) {
            toast.error('Please fill in IP address and password')
            return
        }

        setIsTesting(true)
        try {
            const response = await fetch('/api/routers/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    host: formData.ipAddress,
                    port: formData.apiPort,
                    username: formData.username,
                    password: formData.password,
                    useTLS: formData.useSSL,
                }),
            })
            const result = await response.json()

            if (result.success) {
                toast.success(`Connected to ${result.identity}`, {
                    description: `RouterOS ${result.version}`,
                })
            } else {
                toast.error('Connection failed', {
                    description: result.error,
                })
            }
        } catch (error) {
            toast.error('Connection test failed')
        } finally {
            setIsTesting(false)
        }
    }

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault()
        onSave(formData)
    }

    // Reset form when dialog closes
    useEffect(() => {
        if (!open) {
            setFormData({
                name: '',
                ipAddress: '',
                apiPort: 8728,
                useSSL: false,
                username: 'admin',
                password: '',
                hotspotEnabled: true,
                pppoeEnabled: false,
            })
            setShowPassword(false)
        }
    }, [open])

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Add New Router</DialogTitle>
                    <DialogDescription>
                        Enter the connection details for your MikroTik router.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="name">Router Name</Label>
                            <Input
                                id="name"
                                placeholder="My Router"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="ip">IP Address</Label>
                                <Input
                                    id="ip"
                                    placeholder="192.168.1.1"
                                    value={formData.ipAddress}
                                    onChange={(e) => setFormData({ ...formData, ipAddress: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="port">API Port</Label>
                                <Input
                                    id="port"
                                    type="number"
                                    value={formData.apiPort}
                                    onChange={(e) => setFormData({ ...formData, apiPort: parseInt(e.target.value) })}
                                    required
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
                                    value={formData.username}
                                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="password">Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        required
                                    />
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="absolute right-0 top-0 h-full px-3"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center space-x-2">
                            <Checkbox
                                id="ssl"
                                checked={formData.useSSL}
                                onCheckedChange={(checked) => setFormData({ ...formData, useSSL: !!checked })}
                            />
                            <Label htmlFor="ssl" className="text-sm">Use SSL/TLS</Label>
                        </div>
                        <div className="flex gap-4 pt-2">
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="hotspot"
                                    checked={formData.hotspotEnabled}
                                    onCheckedChange={(checked) => setFormData({ ...formData, hotspotEnabled: !!checked })}
                                />
                                <Label htmlFor="hotspot" className="text-sm">Enable Hotspot</Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Checkbox
                                    id="pppoe"
                                    checked={formData.pppoeEnabled}
                                    onCheckedChange={(checked) => setFormData({ ...formData, pppoeEnabled: !!checked })}
                                />
                                <Label htmlFor="pppoe" className="text-sm">Enable PPPoE</Label>
                            </div>
                        </div>
                    </div>
                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={handleTest} disabled={isTesting || isSaving}>
                            {isTesting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Testing...
                                </>
                            ) : (
                                <>
                                    <Power className="mr-2 h-4 w-4" />
                                    Test
                                </>
                            )}
                        </Button>
                        <Button type="submit" disabled={isTesting || isSaving}>
                            {isSaving ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Adding...
                                </>
                            ) : (
                                'Add Router'
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}

export default function RoutersPage() {
    const [routers, setRouters] = useState<RouterData[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [refreshingIds, setRefreshingIds] = useState<Set<string>>(new Set())

    // Fetch routers from API
    const fetchRouters = useCallback(async () => {
        try {
            const response = await fetch('/api/routers')
            if (response.ok) {
                const data = await response.json()
                setRouters(data)
            } else {
                toast.error('Failed to fetch routers')
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
            toast.error('Failed to fetch routers')
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchRouters()
    }, [fetchRouters])

    const handleAddRouter = async (data: {
        name: string
        ipAddress: string
        apiPort: number
        useSSL: boolean
        username: string
        password: string
        hotspotEnabled: boolean
        pppoeEnabled: boolean
    }) => {
        setIsSaving(true)
        try {
            const response = await fetch('/api/routers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            })

            const result = await response.json()

            if (response.ok) {
                toast.success(`Router "${data.name}" added successfully!`)
                setIsAddDialogOpen(false)
                fetchRouters() // Refresh list
            } else {
                toast.error(result.error || 'Failed to add router')
            }
        } catch (error) {
            toast.error('Failed to add router')
        } finally {
            setIsSaving(false)
        }
    }

    const [deleteRouterId, setDeleteRouterId] = useState<string | null>(null)

    const handleDeleteRouter = async (id: string) => {
        try {
            const response = await fetch(`/api/routers/${id}`, {
                method: 'DELETE',
            })

            if (response.ok) {
                setRouters(routers.filter(r => r.id !== id))
                toast.success('Router deleted')
            } else {
                toast.error('Failed to delete router')
            }
        } catch (error) {
            toast.error('Failed to delete router')
        }
        setDeleteRouterId(null)
    }

    const handleRefreshRouter = async (id: string) => {
        setRefreshingIds(prev => new Set(prev).add(id))

        try {
            const response = await fetch(`/api/routers/${id}/status`, {
                method: 'POST',
            })

            if (response.ok) {
                const updatedRouter = await response.json()
                setRouters(prev => prev.map(r => r.id === id ? { ...r, ...updatedRouter } : r))
                toast.success('Router status updated')
            } else {
                toast.error('Failed to refresh router status')
            }
        } catch (error) {
            toast.error('Failed to refresh router status')
        } finally {
            setRefreshingIds(prev => {
                const next = new Set(prev)
                next.delete(id)
                return next
            })
        }
    }

    const handleRefreshAll = async () => {
        toast.info('Refreshing all routers...')
        for (const router of routers) {
            await handleRefreshRouter(router.id)
        }
    }

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Routers</h1>
                    <p className="text-muted-foreground">
                        Manage your MikroTik routers
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefreshAll} disabled={routers.length === 0}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Refresh All
                    </Button>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Router
                    </Button>
                </div>
            </div>

            {/* Loading State */}
            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
            ) : routers.length === 0 ? (
                <Card className="py-12">
                    <CardContent className="text-center">
                        <Router className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                        <h3 className="text-lg font-semibold">No routers configured</h3>
                        <p className="text-muted-foreground mb-4">
                            Add your first MikroTik router to get started.
                        </p>
                        <Button onClick={() => setIsAddDialogOpen(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            Add Router
                        </Button>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {routers.map((router) => (
                        <RouterCard
                            key={router.id}
                            router={router}
                            onEdit={() => toast.info('Edit dialog coming soon')}
                            onDelete={() => setDeleteRouterId(router.id)}
                            onRefresh={() => handleRefreshRouter(router.id)}
                            isRefreshing={refreshingIds.has(router.id)}
                        />
                    ))}
                </div>
            )}

            {/* Add Router Dialog */}
            <AddRouterDialog
                open={isAddDialogOpen}
                onOpenChange={setIsAddDialogOpen}
                onSave={handleAddRouter}
                isSaving={isSaving}
            />

            {/* Delete Confirmation Dialog */}
            <ConfirmDialog
                open={!!deleteRouterId}
                onOpenChange={(open) => !open && setDeleteRouterId(null)}
                title="Delete Router"
                description="Are you sure you want to delete this router? This will remove all associated data."
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteRouterId) handleDeleteRouter(deleteRouterId) }}
            />
        </div>
    )
}
