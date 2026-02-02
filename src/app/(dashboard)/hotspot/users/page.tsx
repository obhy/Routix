'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Wifi,
    Users,
    RefreshCw,
    Search,
    Clock,
    Monitor,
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

interface HotspotUser {
    id: string
    name: string
    server: string
    profile: string
    macAddress: string
    ipAddress: string
    uptime: string
    bytesIn: string
    bytesOut: string
    comment: string
    disabled: boolean
    limitUptime: string
    limitBytesTotal: string
    isActive: boolean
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

// Format uptime to readable format
function formatUptime(uptime: string): string {
    if (!uptime || uptime === '0s') return '-'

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

export default function HotspotUsersPage() {
    const [users, setUsers] = useState<HotspotUser[]>([])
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
    const [newUser, setNewUser] = useState({
        name: '',
        password: '',
        profile: 'default',
        comment: '',
        routerId: '',
    })

    // Fetch routers for filter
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
                // Set default router for new user form
                if (hotspotRouters.length > 0 && !newUser.routerId) {
                    setNewUser(prev => ({ ...prev, routerId: hotspotRouters[0].id }))
                }
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [newUser.routerId])

    // Fetch hotspot users
    const fetchUsers = useCallback(async () => {
        try {
            const params = new URLSearchParams()
            if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
            params.set('type', 'all') // Always fetch all users

            const response = await fetch(`/api/hotspot/users?${params}`)
            if (response.ok) {
                const data = await response.json()
                setUsers(data.users || [])
            } else {
                toast.error('Failed to fetch hotspot users')
            }
        } catch (error) {
            console.error('Error fetching users:', error)
            toast.error('Failed to fetch hotspot users')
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

    const handleRefresh = () => {
        setIsRefreshing(true)
        fetchUsers()
    }

    const [disconnectUser, setDisconnectUser] = useState<HotspotUser | null>(null)
    const [deleteUser, setDeleteUser] = useState<HotspotUser | null>(null)

    const handleDisconnect = async (user: HotspotUser) => {
        setActionIds(prev => new Set(prev).add(user.id))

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
                // Update user status locally
                setUsers(prev => prev.map(u =>
                    u.id === user.id ? { ...u, isActive: false, uptime: '0s', bytesIn: '0', bytesOut: '0' } : u
                ))
            } else {
                toast.error('Failed to disconnect user')
            }
        } catch (error) {
            toast.error('Failed to disconnect user')
        } finally {
            setActionIds(prev => {
                const next = new Set(prev)
                next.delete(user.id)
                return next
            })
        }
        setDisconnectUser(null)
    }

    const handleDeleteUser = async (user: HotspotUser) => {
        setActionIds(prev => new Set(prev).add(user.id))

        try {
            const response = await fetch('/api/hotspot/users', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: user.routerId,
                    userId: user.id,
                    isActive: user.isActive,
                    deleteRegistered: true,
                }),
            })

            if (response.ok) {
                toast.success(`Deleted ${user.name}`)
                setUsers(prev => prev.filter(u => u.id !== user.id))
            } else {
                toast.error('Failed to delete user')
            }
        } catch (error) {
            toast.error('Failed to delete user')
        } finally {
            setActionIds(prev => {
                const next = new Set(prev)
                next.delete(user.id)
                return next
            })
        }
        setDeleteUser(null)
    }

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newUser.name || !newUser.routerId) {
            toast.error('Please fill in required fields')
            return
        }

        setIsSaving(true)
        try {
            const response = await fetch('/api/hotspot/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newUser),
            })

            const result = await response.json()

            if (response.ok) {
                toast.success(`User "${newUser.name}" created`)
                setIsAddDialogOpen(false)
                setNewUser({
                    name: '',
                    password: '',
                    profile: 'default',
                    comment: '',
                    routerId: routers[0]?.id || '',
                })
                fetchUsers()
            } else {
                toast.error(result.error || 'Failed to create user')
            }
        } catch (error) {
            toast.error('Failed to create user')
        } finally {
            setIsSaving(false)
        }
    }

    // Filter users by search query and tab
    const filteredUsers = users.filter(user => {
        const matchesSearch =
            user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.ipAddress.includes(searchQuery) ||
            user.macAddress.toLowerCase().includes(searchQuery.toLowerCase())

        if (activeTab === 'active') return matchesSearch && user.isActive
        if (activeTab === 'inactive') return matchesSearch && !user.isActive
        return matchesSearch
    })

    // Calculate stats
    const activeUsers = users.filter(u => u.isActive)
    const totalBytesIn = activeUsers.reduce((sum, u) => sum + (parseInt(u.bytesIn) || 0), 0)
    const totalBytesOut = activeUsers.reduce((sum, u) => sum + (parseInt(u.bytesOut) || 0), 0)

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Wifi className="h-8 w-8" />
                        Hotspot Users
                    </h1>
                    <p className="text-muted-foreground">
                        Manage hotspot users and connections
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add User
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{users.length}</div>
                        <p className="text-xs text-muted-foreground">
                            Registered accounts
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active Now</CardTitle>
                        <UserCheck className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{activeUsers.length}</div>
                        <p className="text-xs text-muted-foreground">
                            Currently online
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Download</CardTitle>
                        <Download className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatBytes(totalBytesIn)}</div>
                        <p className="text-xs text-muted-foreground">
                            Total received
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Upload</CardTitle>
                        <Upload className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatBytes(totalBytesOut)}</div>
                        <p className="text-xs text-muted-foreground">
                            Total sent
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <div className="flex items-center justify-between">
                    <TabsList>
                        <TabsTrigger value="all" className="gap-2">
                            <Users className="h-4 w-4" />
                            All ({users.length})
                        </TabsTrigger>
                        <TabsTrigger value="active" className="gap-2">
                            <UserCheck className="h-4 w-4" />
                            Active ({activeUsers.length})
                        </TabsTrigger>
                        <TabsTrigger value="inactive" className="gap-2">
                            <UserX className="h-4 w-4" />
                            Inactive ({users.length - activeUsers.length})
                        </TabsTrigger>
                    </TabsList>

                    {/* Filters */}
                    <div className="flex gap-4">
                        <div className="relative max-w-sm">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10 w-[250px]"
                            />
                        </div>
                        <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Select router" />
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
                </div>

                {/* Users Table */}
                <TabsContent value={activeTab} className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>
                                {activeTab === 'all' ? 'All Users' : activeTab === 'active' ? 'Active Users' : 'Inactive Users'}
                            </CardTitle>
                            <CardDescription>
                                {filteredUsers.length} user{filteredUsers.length !== 1 ? 's' : ''}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="flex items-center justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : filteredUsers.length === 0 ? (
                                <div className="text-center py-12">
                                    <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                                    <h3 className="text-lg font-semibold">No users found</h3>
                                    <p className="text-muted-foreground">
                                        {searchQuery ? 'No users match your search' : 'No hotspot users yet'}
                                    </p>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Username</TableHead>
                                            <TableHead>Profile</TableHead>
                                            <TableHead>IP Address</TableHead>
                                            <TableHead>MAC Address</TableHead>
                                            <TableHead>Uptime</TableHead>
                                            <TableHead>Traffic</TableHead>
                                            <TableHead>Router</TableHead>
                                            <TableHead className="w-[50px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredUsers.map((user) => (
                                            <TableRow key={`${user.routerId}-${user.id}`}>
                                                <TableCell>
                                                    {user.isActive ? (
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
                                                        <span className="font-medium">{user.name}</span>
                                                        {user.comment && (
                                                            <p className="text-xs text-muted-foreground">{user.comment}</p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{user.profile}</Badge>
                                                </TableCell>
                                                <TableCell className="font-mono text-sm">
                                                    {user.ipAddress || '-'}
                                                </TableCell>
                                                <TableCell className="font-mono text-sm text-muted-foreground">
                                                    {user.macAddress || '-'}
                                                </TableCell>
                                                <TableCell>
                                                    {user.isActive ? (
                                                        <div className="flex items-center gap-1 text-sm">
                                                            <Clock className="h-3 w-3 text-muted-foreground" />
                                                            {formatUptime(user.uptime)}
                                                        </div>
                                                    ) : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    {user.isActive ? (
                                                        <div className="text-xs space-y-0.5">
                                                            <div className="text-green-600">↓ {formatBytes(user.bytesIn)}</div>
                                                            <div className="text-blue-600">↑ {formatBytes(user.bytesOut)}</div>
                                                        </div>
                                                    ) : '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="text-xs">
                                                        {user.routerName}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                <MoreHorizontal className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            {user.isActive && (
                                                                <DropdownMenuItem
                                                                    onClick={() => setDisconnectUser(user)}
                                                                    disabled={actionIds.has(user.id)}
                                                                >
                                                                    {actionIds.has(user.id) ? (
                                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                    ) : (
                                                                        <LogOut className="mr-2 h-4 w-4" />
                                                                    )}
                                                                    Disconnect
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                onClick={() => setDeleteUser(user)}
                                                                disabled={actionIds.has(user.id)}
                                                                className="text-destructive"
                                                            >
                                                                {actionIds.has(user.id) ? (
                                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                ) : (
                                                                    <Trash className="mr-2 h-4 w-4" />
                                                                )}
                                                                Delete User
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

            {/* Add User Dialog */}
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Hotspot User</DialogTitle>
                        <DialogDescription>
                            Create a new hotspot user account
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddUser}>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="router">Router *</Label>
                                <Select
                                    value={newUser.routerId}
                                    onValueChange={(v) => setNewUser(prev => ({ ...prev, routerId: v }))}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select router" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {routers.map((router) => (
                                            <SelectItem key={router.id} value={router.id}>
                                                {router.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="username">Username *</Label>
                                <Input
                                    id="username"
                                    placeholder="Enter username"
                                    value={newUser.name}
                                    onChange={(e) => setNewUser(prev => ({ ...prev, name: e.target.value }))}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="password">Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        placeholder="Enter password"
                                        value={newUser.password}
                                        onChange={(e) => setNewUser(prev => ({ ...prev, password: e.target.value }))}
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
                            <div className="grid gap-2">
                                <Label htmlFor="profile">Profile</Label>
                                <Input
                                    id="profile"
                                    placeholder="default"
                                    value={newUser.profile}
                                    onChange={(e) => setNewUser(prev => ({ ...prev, profile: e.target.value }))}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="comment">Comment</Label>
                                <Input
                                    id="comment"
                                    placeholder="Optional comment"
                                    value={newUser.comment}
                                    onChange={(e) => setNewUser(prev => ({ ...prev, comment: e.target.value }))}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSaving}>
                                {isSaving ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    'Create User'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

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
                open={!!deleteUser}
                onOpenChange={(open) => !open && setDeleteUser(null)}
                title="Delete User"
                description={`Are you sure you want to delete "${deleteUser?.name}" permanently? This cannot be undone.`}
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteUser) handleDeleteUser(deleteUser) }}
            />
        </div>
    )
}
