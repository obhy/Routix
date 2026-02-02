'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Network,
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
    Plus,
    Trash,
    UserCheck,
    UserX,
    Eye,
    EyeOff,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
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
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface PPPoESecret {
    id: string
    name: string
    password: string
    service: string
    profile: string
    localAddress: string
    remoteAddress: string
    comment: string
    disabled: boolean
    isActive: boolean
    callerID: string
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

function formatBytes(bytes: string | number): string {
    const num = typeof bytes === 'string' ? parseInt(bytes) : bytes
    if (isNaN(num) || num === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(num) / Math.log(k))
    return parseFloat((num / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

function formatUptime(uptime: string): string {
    if (!uptime || uptime === '0s') return '-'
    const weeks = uptime.match(/(\d+)w/)?.[1]
    const days = uptime.match(/(\d+)d/)?.[1]
    const hours = uptime.match(/(\d+)h/)?.[1]
    const minutes = uptime.match(/(\d+)m/)?.[1]
    const parts: string[] = []
    if (weeks) parts.push(`${weeks}w`)
    if (days) parts.push(`${days}d`)
    if (hours) parts.push(`${hours}h`)
    if (minutes) parts.push(`${minutes}m`)
    return parts.slice(0, 2).join(' ') || uptime
}

export default function PPPoESecretsPage() {
    const [secrets, setSecrets] = useState<PPPoESecret[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState<string>('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [actionIds, setActionIds] = useState<Set<string>>(new Set())
    const [activeTab, setActiveTab] = useState<string>('all')
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [showPassword, setShowPassword] = useState(false)
    const [newSecret, setNewSecret] = useState({
        name: '',
        password: '',
        profile: 'default',
        service: 'pppoe',
        localAddress: '',
        remoteAddress: '',
        comment: '',
        routerId: '',
    })

    const fetchRouters = useCallback(async () => {
        try {
            const response = await fetch('/api/routers')
            if (response.ok) {
                const data = await response.json()
                const pppoeRouters = data.filter((r: { pppoeEnabled: boolean }) => r.pppoeEnabled)
                setRouters(pppoeRouters.map((r: { id: string; name: string }) => ({
                    id: r.id,
                    name: r.name,
                })))
                if (pppoeRouters.length > 0 && !newSecret.routerId) {
                    setNewSecret(prev => ({ ...prev, routerId: pppoeRouters[0].id }))
                }
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [newSecret.routerId])

    const fetchSecrets = useCallback(async () => {
        try {
            const params = new URLSearchParams()
            if (selectedRouter !== 'all') params.set('routerId', selectedRouter)

            const response = await fetch(`/api/pppoe/secrets?${params}`)
            if (response.ok) {
                const data = await response.json()
                setSecrets(data.secrets || [])
            } else {
                toast.error('Failed to fetch PPPoE secrets')
            }
        } catch (error) {
            console.error('Error fetching secrets:', error)
        } finally {
            setIsLoading(false)
            setIsRefreshing(false)
        }
    }, [selectedRouter])

    useEffect(() => { fetchRouters() }, [fetchRouters])
    useEffect(() => { setIsLoading(true); fetchSecrets() }, [fetchSecrets, selectedRouter])

    const handleRefresh = () => { setIsRefreshing(true); fetchSecrets() }

    const [disconnectSecret, setDisconnectSecret] = useState<PPPoESecret | null>(null)
    const [deleteSecret, setDeleteSecret] = useState<PPPoESecret | null>(null)

    const handleDisconnect = async (secret: PPPoESecret) => {
        setActionIds(prev => new Set(prev).add(secret.id))

        try {
            const response = await fetch('/api/pppoe/secrets', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: secret.routerId,
                    name: secret.name,
                    isActive: true,
                    disconnectOnly: true,
                }),
            })

            if (response.ok) {
                toast.success(`Disconnected ${secret.name}`)
                setSecrets(prev => prev.map(s =>
                    s.id === secret.id ? { ...s, isActive: false, uptime: '0s', bytesIn: '0', bytesOut: '0' } : s
                ))
            } else {
                toast.error('Failed to disconnect')
            }
        } catch (error) {
            toast.error('Failed to disconnect')
        } finally {
            setActionIds(prev => { const next = new Set(prev); next.delete(secret.id); return next })
        }
        setDisconnectSecret(null)
    }

    const handleDeleteSecret = async (secret: PPPoESecret) => {
        setActionIds(prev => new Set(prev).add(secret.id))

        try {
            const response = await fetch('/api/pppoe/secrets', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: secret.routerId,
                    secretId: secret.id,
                    isActive: secret.isActive,
                }),
            })

            if (response.ok) {
                toast.success(`Deleted ${secret.name}`)
                setSecrets(prev => prev.filter(s => s.id !== secret.id))
            } else {
                toast.error('Failed to delete secret')
            }
        } catch (error) {
            toast.error('Failed to delete secret')
        } finally {
            setActionIds(prev => { const next = new Set(prev); next.delete(secret.id); return next })
        }
        setDeleteSecret(null)
    }

    const handleAddSecret = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newSecret.name || !newSecret.password || !newSecret.routerId) {
            toast.error('Please fill in required fields')
            return
        }

        setIsSaving(true)
        try {
            const response = await fetch('/api/pppoe/secrets', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newSecret),
            })

            const result = await response.json()
            if (response.ok) {
                toast.success(`Secret "${newSecret.name}" created`)
                setIsAddDialogOpen(false)
                setNewSecret({ name: '', password: '', profile: 'default', service: 'pppoe', localAddress: '', remoteAddress: '', comment: '', routerId: routers[0]?.id || '' })
                fetchSecrets()
            } else {
                toast.error(result.error || 'Failed to create secret')
            }
        } catch (error) {
            toast.error('Failed to create secret')
        } finally {
            setIsSaving(false)
        }
    }

    const filteredSecrets = secrets.filter(secret => {
        const matchesSearch = secret.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            secret.comment.toLowerCase().includes(searchQuery.toLowerCase())
        if (activeTab === 'active') return matchesSearch && secret.isActive
        if (activeTab === 'inactive') return matchesSearch && !secret.isActive
        return matchesSearch
    })

    const activeSecrets = secrets.filter(s => s.isActive)
    const totalBytesIn = activeSecrets.reduce((sum, s) => sum + (parseInt(s.bytesIn) || 0), 0)
    const totalBytesOut = activeSecrets.reduce((sum, s) => sum + (parseInt(s.bytesOut) || 0), 0)

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Network className="h-8 w-8" />
                        PPPoE Secrets
                    </h1>
                    <p className="text-muted-foreground">Manage PPPoE subscriber accounts</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Secret
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Secrets</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{secrets.length}</div>
                        <p className="text-xs text-muted-foreground">Subscriber accounts</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active Now</CardTitle>
                        <UserCheck className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{activeSecrets.length}</div>
                        <p className="text-xs text-muted-foreground">Currently online</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Download</CardTitle>
                        <Download className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatBytes(totalBytesIn)}</div>
                        <p className="text-xs text-muted-foreground">Total received</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Upload</CardTitle>
                        <Upload className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatBytes(totalBytesOut)}</div>
                        <p className="text-xs text-muted-foreground">Total sent</p>
                    </CardContent>
                </Card>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <div className="flex items-center justify-between">
                    <TabsList>
                        <TabsTrigger value="all" className="gap-2">
                            <Users className="h-4 w-4" />All ({secrets.length})
                        </TabsTrigger>
                        <TabsTrigger value="active" className="gap-2">
                            <UserCheck className="h-4 w-4" />Active ({activeSecrets.length})
                        </TabsTrigger>
                        <TabsTrigger value="inactive" className="gap-2">
                            <UserX className="h-4 w-4" />Inactive ({secrets.length - activeSecrets.length})
                        </TabsTrigger>
                    </TabsList>
                    <div className="flex gap-4">
                        <div className="relative max-w-sm">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 w-[250px]" />
                        </div>
                        <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                            <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Routers" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Routers</SelectItem>
                                {routers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <TabsContent value={activeTab} className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>{activeTab === 'all' ? 'All Secrets' : activeTab === 'active' ? 'Active Secrets' : 'Inactive Secrets'}</CardTitle>
                            <CardDescription>{filteredSecrets.length} secret{filteredSecrets.length !== 1 ? 's' : ''}</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
                            ) : filteredSecrets.length === 0 ? (
                                <div className="text-center py-12">
                                    <Network className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                                    <h3 className="text-lg font-semibold">No secrets found</h3>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Username</TableHead>
                                            <TableHead>Profile</TableHead>
                                            <TableHead>Remote IP</TableHead>
                                            <TableHead>Uptime</TableHead>
                                            <TableHead>Traffic</TableHead>
                                            <TableHead>Router</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredSecrets.map((secret) => (
                                            <TableRow key={`${secret.routerId}-${secret.id}`}>
                                                <TableCell>
                                                    {secret.isActive ? (
                                                        <div className="flex items-center gap-2">
                                                            <div className="relative">
                                                                <div className="h-2.5 w-2.5 rounded-full bg-green-500" />
                                                                <div className="absolute inset-0 h-2.5 w-2.5 rounded-full bg-green-500 animate-ping opacity-75" />
                                                            </div>
                                                            <span className="text-xs text-green-600 font-medium">Online</span>
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-2">
                                                            <div className="h-2.5 w-2.5 rounded-full bg-gray-400" />
                                                            <span className="text-xs text-muted-foreground">Offline</span>
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <div>
                                                        <span className="font-medium">{secret.name}</span>
                                                        {secret.comment && <p className="text-xs text-muted-foreground">{secret.comment}</p>}
                                                    </div>
                                                </TableCell>
                                                <TableCell><Badge variant="outline">{secret.profile}</Badge></TableCell>
                                                <TableCell className="font-mono text-sm">{secret.remoteAddress || '-'}</TableCell>
                                                <TableCell>
                                                    {secret.isActive ? (
                                                        <div className="flex items-center gap-1 text-sm">
                                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                                            {formatUptime(secret.uptime)}
                                                        </div>
                                                    ) : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    {secret.isActive ? (
                                                        <div className="text-xs space-y-0.5">
                                                            <div className="text-green-600">↓ {formatBytes(secret.bytesIn)}</div>
                                                            <div className="text-blue-600">↑ {formatBytes(secret.bytesOut)}</div>
                                                        </div>
                                                    ) : '-'}
                                                </TableCell>
                                                <TableCell><Badge variant="secondary" className="text-xs">{secret.routerName}</Badge></TableCell>
                                                <TableCell>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            {secret.isActive && (
                                                                <DropdownMenuItem onClick={() => setDisconnectSecret(secret)} disabled={actionIds.has(secret.id)}>
                                                                    {actionIds.has(secret.id) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogOut className="mr-2 h-4 w-4" />}
                                                                    Disconnect
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem onClick={() => setDeleteSecret(secret)} disabled={actionIds.has(secret.id)} className="text-destructive">
                                                                {actionIds.has(secret.id) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash className="mr-2 h-4 w-4" />}
                                                                Delete Secret
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add PPPoE Secret</DialogTitle>
                        <DialogDescription>Create a new subscriber account</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddSecret}>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label>Router *</Label>
                                <Select value={newSecret.routerId} onValueChange={(v) => setNewSecret(prev => ({ ...prev, routerId: v }))}>
                                    <SelectTrigger><SelectValue placeholder="Select router" /></SelectTrigger>
                                    <SelectContent>{routers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label>Username *</Label>
                                <Input placeholder="Enter username" value={newSecret.name} onChange={(e) => setNewSecret(prev => ({ ...prev, name: e.target.value }))} required />
                            </div>
                            <div className="grid gap-2">
                                <Label>Password *</Label>
                                <div className="relative">
                                    <Input type={showPassword ? 'text' : 'password'} placeholder="Enter password" value={newSecret.password} onChange={(e) => setNewSecret(prev => ({ ...prev, password: e.target.value }))} required />
                                    <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full px-3" onClick={() => setShowPassword(!showPassword)}>
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </Button>
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>Profile</Label>
                                <Input placeholder="default" value={newSecret.profile} onChange={(e) => setNewSecret(prev => ({ ...prev, profile: e.target.value }))} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label>Local Address</Label>
                                    <Input placeholder="Optional" value={newSecret.localAddress} onChange={(e) => setNewSecret(prev => ({ ...prev, localAddress: e.target.value }))} />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Remote Address</Label>
                                    <Input placeholder="Optional" value={newSecret.remoteAddress} onChange={(e) => setNewSecret(prev => ({ ...prev, remoteAddress: e.target.value }))} />
                                </div>
                            </div>
                            <div className="grid gap-2">
                                <Label>Comment</Label>
                                <Input placeholder="Optional comment" value={newSecret.comment} onChange={(e) => setNewSecret(prev => ({ ...prev, comment: e.target.value }))} />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
                            <Button type="submit" disabled={isSaving}>
                                {isSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : 'Create Secret'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={!!disconnectSecret}
                onOpenChange={(open) => !open && setDisconnectSecret(null)}
                title="Disconnect User"
                description={`Are you sure you want to disconnect "${disconnectSecret?.name}"?`}
                confirmText="Disconnect"
                variant="destructive"
                onConfirm={() => { if (disconnectSecret) handleDisconnect(disconnectSecret) }}
            />

            <ConfirmDialog
                open={!!deleteSecret}
                onOpenChange={(open) => !open && setDeleteSecret(null)}
                title="Delete Secret"
                description={`Are you sure you want to delete "${deleteSecret?.name}" permanently?`}
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteSecret) handleDeleteSecret(deleteSecret) }}
            />
        </div>
    )
}
