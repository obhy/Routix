'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Shield,
    RefreshCw,
    Search,
    Clock,
    Users,
    Gauge,
    MoreHorizontal,
    Loader2,
    Plus,
    Trash,
    Pencil,
    Router,
    ArrowUpDown,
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
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface HotspotProfile {
    id: string
    name: string
    sharedUsers: string
    rateLimit: string
    sessionTimeout: string
    idleTimeout: string
    keepaliveTimeout: string
    statusAutorefresh: string
    macCookieTimeout: string
    addressPool: string
    parentQueue: string
    routerName: string
    routerId: string
}

interface RouterOption {
    id: string
    name: string
}

// Parse rate limit string
function parseRateLimit(rateLimit: string): { upload: string; download: string } {
    if (!rateLimit) return { upload: '-', download: '-' }
    const parts = rateLimit.split('/')
    return {
        upload: parts[0] || '-',
        download: parts[1] || parts[0] || '-',
    }
}

// Format rate limit for display
function formatSpeed(speed: string): string {
    if (!speed || speed === '-' || speed === '0') return 'Unlimited'

    const num = parseInt(speed)
    if (isNaN(num)) return speed

    if (num >= 1000000) return `${(num / 1000000).toFixed(0)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K`
    return speed
}

export default function HotspotProfilesPage() {
    const [profiles, setProfiles] = useState<HotspotProfile[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState<string>('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [actionIds, setActionIds] = useState<Set<string>>(new Set())
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [editingProfile, setEditingProfile] = useState<HotspotProfile | null>(null)
    const [formData, setFormData] = useState({
        name: '',
        sharedUsers: '1',
        rateLimit: '',
        sessionTimeout: '',
        idleTimeout: '',
        routerId: '',
    })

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
                if (hotspotRouters.length > 0 && !formData.routerId) {
                    setFormData(prev => ({ ...prev, routerId: hotspotRouters[0].id }))
                }
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [formData.routerId])

    // Fetch profiles
    const fetchProfiles = useCallback(async () => {
        try {
            const url = selectedRouter !== 'all'
                ? `/api/hotspot/profiles?routerId=${selectedRouter}`
                : '/api/hotspot/profiles'

            const response = await fetch(url)
            if (response.ok) {
                const data = await response.json()
                setProfiles(data.profiles || [])
            } else {
                toast.error('Failed to fetch profiles')
            }
        } catch (error) {
            console.error('Error fetching profiles:', error)
            toast.error('Failed to fetch profiles')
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
        fetchProfiles()
    }, [fetchProfiles, selectedRouter])

    const handleRefresh = () => {
        setIsRefreshing(true)
        fetchProfiles()
    }

    const handleAddProfile = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!formData.name || !formData.routerId) {
            toast.error('Please fill in required fields')
            return
        }

        setIsSaving(true)
        try {
            const response = await fetch('/api/hotspot/profiles', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            })

            const result = await response.json()

            if (response.ok) {
                toast.success(`Profile "${formData.name}" created`)
                setIsAddDialogOpen(false)
                resetForm()
                fetchProfiles()
            } else {
                toast.error(result.error || 'Failed to create profile')
            }
        } catch (error) {
            toast.error('Failed to create profile')
        } finally {
            setIsSaving(false)
        }
    }

    const handleEditProfile = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!editingProfile) return

        setIsSaving(true)
        try {
            const response = await fetch('/api/hotspot/profiles', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: editingProfile.routerId,
                    profileId: editingProfile.id,
                    sharedUsers: formData.sharedUsers,
                    rateLimit: formData.rateLimit,
                    sessionTimeout: formData.sessionTimeout,
                    idleTimeout: formData.idleTimeout,
                }),
            })

            if (response.ok) {
                toast.success('Profile updated')
                setIsEditDialogOpen(false)
                setEditingProfile(null)
                resetForm()
                fetchProfiles()
            } else {
                const result = await response.json()
                toast.error(result.error || 'Failed to update profile')
            }
        } catch (error) {
            toast.error('Failed to update profile')
        } finally {
            setIsSaving(false)
        }
    }

    const [deleteProfile, setDeleteProfile] = useState<HotspotProfile | null>(null)

    const handleDeleteProfile = async (profile: HotspotProfile) => {
        if (profile.name === 'default') {
            toast.error('Cannot delete default profile')
            return
        }

        setActionIds(prev => new Set(prev).add(profile.id))

        try {
            const response = await fetch('/api/hotspot/profiles', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: profile.routerId,
                    profileId: profile.id,
                }),
            })

            if (response.ok) {
                toast.success(`Deleted ${profile.name}`)
                setProfiles(prev => prev.filter(p => p.id !== profile.id))
            } else {
                toast.error('Failed to delete profile')
            }
        } catch (error) {
            toast.error('Failed to delete profile')
        } finally {
            setActionIds(prev => {
                const next = new Set(prev)
                next.delete(profile.id)
                return next
            })
        }
        setDeleteProfile(null)
    }

    const openEditDialog = (profile: HotspotProfile) => {
        setEditingProfile(profile)
        setFormData({
            name: profile.name,
            sharedUsers: profile.sharedUsers,
            rateLimit: profile.rateLimit,
            sessionTimeout: profile.sessionTimeout,
            idleTimeout: profile.idleTimeout,
            routerId: profile.routerId,
        })
        setIsEditDialogOpen(true)
    }

    const resetForm = () => {
        setFormData({
            name: '',
            sharedUsers: '1',
            rateLimit: '',
            sessionTimeout: '',
            idleTimeout: '',
            routerId: routers[0]?.id || '',
        })
    }

    // Filter profiles
    const filteredProfiles = profiles.filter(profile =>
        profile.name.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Shield className="h-8 w-8" />
                        Hotspot Profiles
                    </h1>
                    <p className="text-muted-foreground">
                        Manage rate limits and session settings
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    <Button onClick={() => setIsAddDialogOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Profile
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Profiles</CardTitle>
                        <Shield className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{profiles.length}</div>
                        <p className="text-xs text-muted-foreground">
                            Across all routers
                        </p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">With Rate Limits</CardTitle>
                        <Gauge className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {profiles.filter(p => p.rateLimit).length}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Bandwidth controlled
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
                            Hotspot enabled
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex gap-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        placeholder="Search profiles..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10"
                    />
                </div>
                <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                    <SelectTrigger className="w-[200px]">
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

            {/* Profiles Table */}
            <Card>
                <CardHeader>
                    <CardTitle>Profiles</CardTitle>
                    <CardDescription>
                        {filteredProfiles.length} profile{filteredProfiles.length !== 1 ? 's' : ''}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : filteredProfiles.length === 0 ? (
                        <div className="text-center py-12">
                            <Shield className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                            <h3 className="text-lg font-semibold">No profiles found</h3>
                            <p className="text-muted-foreground">
                                {searchQuery ? 'No profiles match your search' : 'No hotspot profiles yet'}
                            </p>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Profile Name</TableHead>
                                    <TableHead>Shared Users</TableHead>
                                    <TableHead>Rate Limit</TableHead>
                                    <TableHead>Session Timeout</TableHead>
                                    <TableHead>Idle Timeout</TableHead>
                                    <TableHead>Router</TableHead>
                                    <TableHead className="w-[50px]"></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredProfiles.map((profile) => {
                                    const rates = parseRateLimit(profile.rateLimit)
                                    return (
                                        <TableRow key={`${profile.routerId}-${profile.id}`}>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Shield className="h-4 w-4 text-muted-foreground" />
                                                    <span className="font-medium">{profile.name}</span>
                                                    {profile.name === 'default' && (
                                                        <Badge variant="secondary" className="text-xs">Default</Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1">
                                                    <Users className="h-3 w-3 text-muted-foreground" />
                                                    {profile.sharedUsers === 'unlimited' ? '∞' : profile.sharedUsers}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {profile.rateLimit ? (
                                                    <div className="space-y-0.5 text-xs">
                                                        <div className="flex items-center gap-1">
                                                            <span className="text-blue-600">↑</span>
                                                            {formatSpeed(rates.upload)}
                                                        </div>
                                                        <div className="flex items-center gap-1">
                                                            <span className="text-green-600">↓</span>
                                                            {formatSpeed(rates.download)}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <Badge variant="outline" className="text-xs">Unlimited</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {profile.sessionTimeout ? (
                                                    <div className="flex items-center gap-1 text-sm">
                                                        <Clock className="h-3 w-3 text-muted-foreground" />
                                                        {profile.sessionTimeout}
                                                    </div>
                                                ) : '-'}
                                            </TableCell>
                                            <TableCell>
                                                {profile.idleTimeout ? (
                                                    <div className="flex items-center gap-1 text-sm">
                                                        <Clock className="h-3 w-3 text-muted-foreground" />
                                                        {profile.idleTimeout}
                                                    </div>
                                                ) : '-'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="text-xs">
                                                    {profile.routerName}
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
                                                        <DropdownMenuItem onClick={() => openEditDialog(profile)}>
                                                            <Pencil className="mr-2 h-4 w-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() => profile.name !== 'default' && setDeleteProfile(profile)}
                                                            disabled={actionIds.has(profile.id) || profile.name === 'default'}
                                                            className="text-destructive"
                                                        >
                                                            {actionIds.has(profile.id) ? (
                                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                            ) : (
                                                                <Trash className="mr-2 h-4 w-4" />
                                                            )}
                                                            Delete
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    )
                                })}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            {/* Add Profile Dialog */}
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Add Hotspot Profile</DialogTitle>
                        <DialogDescription>
                            Create a new user profile with rate limits
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAddProfile}>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="router">Router *</Label>
                                <Select
                                    value={formData.routerId}
                                    onValueChange={(v) => setFormData(prev => ({ ...prev, routerId: v }))}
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
                                <Label htmlFor="name">Profile Name *</Label>
                                <Input
                                    id="name"
                                    placeholder="e.g., 10Mbps, Premium, etc."
                                    value={formData.name}
                                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                    required
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="sharedUsers">Shared Users</Label>
                                <Input
                                    id="sharedUsers"
                                    placeholder="1"
                                    value={formData.sharedUsers}
                                    onChange={(e) => setFormData(prev => ({ ...prev, sharedUsers: e.target.value }))}
                                />
                                <p className="text-xs text-muted-foreground">Number of simultaneous logins allowed</p>
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="rateLimit">Rate Limit</Label>
                                <Input
                                    id="rateLimit"
                                    placeholder="e.g., 5M/10M (upload/download)"
                                    value={formData.rateLimit}
                                    onChange={(e) => setFormData(prev => ({ ...prev, rateLimit: e.target.value }))}
                                />
                                <p className="text-xs text-muted-foreground">Format: upload/download (e.g., 1M/2M)</p>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="sessionTimeout">Session Timeout</Label>
                                    <Input
                                        id="sessionTimeout"
                                        placeholder="e.g., 1h, 1d"
                                        value={formData.sessionTimeout}
                                        onChange={(e) => setFormData(prev => ({ ...prev, sessionTimeout: e.target.value }))}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="idleTimeout">Idle Timeout</Label>
                                    <Input
                                        id="idleTimeout"
                                        placeholder="e.g., 5m"
                                        value={formData.idleTimeout}
                                        onChange={(e) => setFormData(prev => ({ ...prev, idleTimeout: e.target.value }))}
                                    />
                                </div>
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
                                    'Create Profile'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Profile Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Profile: {editingProfile?.name}</DialogTitle>
                        <DialogDescription>
                            Update profile settings
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleEditProfile}>
                        <div className="grid gap-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="editSharedUsers">Shared Users</Label>
                                <Input
                                    id="editSharedUsers"
                                    placeholder="1"
                                    value={formData.sharedUsers}
                                    onChange={(e) => setFormData(prev => ({ ...prev, sharedUsers: e.target.value }))}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="editRateLimit">Rate Limit</Label>
                                <Input
                                    id="editRateLimit"
                                    placeholder="e.g., 5M/10M"
                                    value={formData.rateLimit}
                                    onChange={(e) => setFormData(prev => ({ ...prev, rateLimit: e.target.value }))}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="editSessionTimeout">Session Timeout</Label>
                                    <Input
                                        id="editSessionTimeout"
                                        placeholder="e.g., 1h"
                                        value={formData.sessionTimeout}
                                        onChange={(e) => setFormData(prev => ({ ...prev, sessionTimeout: e.target.value }))}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="editIdleTimeout">Idle Timeout</Label>
                                    <Input
                                        id="editIdleTimeout"
                                        placeholder="e.g., 5m"
                                        value={formData.idleTimeout}
                                        onChange={(e) => setFormData(prev => ({ ...prev, idleTimeout: e.target.value }))}
                                    />
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isSaving}>
                                {isSaving ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    'Save Changes'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={!!deleteProfile}
                onOpenChange={(open) => !open && setDeleteProfile(null)}
                title="Delete Profile"
                description={`Are you sure you want to delete "${deleteProfile?.name}"? This cannot be undone.`}
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteProfile) handleDeleteProfile(deleteProfile) }}
            />
        </div>
    )
}
