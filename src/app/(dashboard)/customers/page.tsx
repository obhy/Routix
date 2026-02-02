'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
    Users, RefreshCw, Search, Plus, MoreHorizontal, Loader2,
    UserCheck, UserX, BanIcon, Phone, Mail, Wifi, Network,
    Calendar, DollarSign, Edit, Trash, ArrowRight, Shield,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
    Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
    Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface Customer {
    id: string
    username: string
    name: string | null
    phone: string | null
    email: string | null
    address: string | null
    type: string
    status: string
    profileName: string
    rateLimit: string | null
    monthlyFee: number
    startedAt: string | null
    expiredAt: string | null
    isolatedAt: string | null
    routerName: string
    routerId: string
    comment: string | null
    createdAt: string
}

interface RouterOption { id: string; name: string }
interface ProfileOption { id: string; name: string }

const statusConfig: Record<string, { color: string; icon: React.ReactNode }> = {
    ACTIVE: { color: 'bg-green-500', icon: <UserCheck className="h-3 w-3" /> },
    ISOLATED: { color: 'bg-amber-500', icon: <BanIcon className="h-3 w-3" /> },
    EXPIRED: { color: 'bg-red-500', icon: <UserX className="h-3 w-3" /> },
    DISABLED: { color: 'bg-gray-500', icon: <UserX className="h-3 w-3" /> },
}

const typeConfig: Record<string, { color: string; icon: React.ReactNode }> = {
    HOTSPOT: { color: 'text-orange-500', icon: <Wifi className="h-4 w-4" /> },
    PPPOE: { color: 'text-blue-500', icon: <Network className="h-4 w-4" /> },
}

export default function CustomersPage() {
    const [customers, setCustomers] = useState<Customer[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [profiles, setProfiles] = useState<ProfileOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [selectedType, setSelectedType] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [isAddOpen, setIsAddOpen] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [activeTab, setActiveTab] = useState('all')

    const [form, setForm] = useState({
        routerId: '', username: '', password: '', type: 'PPPOE',
        name: '', phone: '', email: '', address: '',
        profileName: '', monthlyFee: 0, expiredAt: '', comment: '',
    })
    const [isFetchingProfiles, setIsFetchingProfiles] = useState(false)

    const fetchRouters = useCallback(async () => {
        const res = await fetch('/api/routers')
        if (res.ok) {
            const data = await res.json()
            setRouters(data.map((r: { id: string; name: string }) => ({ id: r.id, name: r.name })))
        }
    }, [])

    const fetchProfiles = useCallback(async (routerId: string, type: string) => {
        if (!routerId) return
        setIsFetchingProfiles(true)
        setProfiles([])
        try {
            const endpoint = type === 'HOTSPOT' ? '/api/hotspot/profiles' : '/api/pppoe/profiles'
            const res = await fetch(`${endpoint}?routerId=${routerId}`)
            if (res.ok) {
                const data = await res.json()
                const profileList = data.profiles || []
                setProfiles(profileList.map((p: { '.id'?: string; id?: string; name: string }) => ({
                    id: p['.id'] || p.id || p.name,
                    name: p.name,
                })))
            }
        } catch (error) {
            console.error('Error fetching profiles:', error)
        } finally {
            setIsFetchingProfiles(false)
        }
    }, [])

    const fetchCustomers = useCallback(async () => {
        const params = new URLSearchParams()
        if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
        if (selectedType !== 'all') params.set('type', selectedType)
        const res = await fetch(`/api/customers?${params}`)
        if (res.ok) {
            const data = await res.json()
            setCustomers(data.customers || [])
        }
        setIsLoading(false)
        setIsRefreshing(false)
    }, [selectedRouter, selectedType])

    useEffect(() => { fetchRouters() }, [fetchRouters])
    useEffect(() => { setIsLoading(true); fetchCustomers() }, [fetchCustomers])

    const handleRefresh = () => { setIsRefreshing(true); fetchCustomers() }

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!form.routerId || !form.username || !form.password) {
            toast.error('Please fill required fields'); return
        }
        setIsSubmitting(true)
        const res = await fetch('/api/customers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        })
        if (res.ok) {
            toast.success('Customer created')
            setIsAddOpen(false)
            setForm({ routerId: '', username: '', password: '', type: 'PPPOE', name: '', phone: '', email: '', address: '', profileName: '', monthlyFee: 0, expiredAt: '', comment: '' })
            fetchCustomers()
        } else {
            const r = await res.json()
            toast.error(r.error || 'Failed')
        }
        setIsSubmitting(false)
    }

    const handleIsolate = async (id: string) => {
        const res = await fetch('/api/customers', {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, action: 'isolate' }),
        })
        if (res.ok) { toast.success('Customer isolated'); fetchCustomers() }
        else toast.error('Failed to isolate')
    }

    const handleEnable = async (id: string) => {
        const res = await fetch('/api/customers', {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, action: 'enable' }),
        })
        if (res.ok) { toast.success('Customer enabled'); fetchCustomers() }
        else toast.error('Failed to enable')
    }

    const [deleteCustomerId, setDeleteCustomerId] = useState<string | null>(null)

    const handleDelete = async (id: string) => {
        const res = await fetch('/api/customers', {
            method: 'DELETE', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id }),
        })
        if (res.ok) { toast.success('Customer deleted'); setCustomers(c => c.filter(x => x.id !== id)) }
        else toast.error('Failed')
        setDeleteCustomerId(null)
    }

    const filtered = customers.filter(c => {
        const matchSearch = c.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.phone || '').includes(searchQuery)
        if (activeTab === 'active') return matchSearch && c.status === 'ACTIVE'
        if (activeTab === 'isolated') return matchSearch && c.status === 'ISOLATED'
        if (activeTab === 'expired') return matchSearch && (c.status === 'EXPIRED' || c.status === 'DISABLED')
        return matchSearch
    })

    const stats = {
        total: customers.length,
        active: customers.filter(c => c.status === 'ACTIVE').length,
        isolated: customers.filter(c => c.status === 'ISOLATED').length,
        expired: customers.filter(c => c.status === 'EXPIRED' || c.status === 'DISABLED').length,
        revenue: customers.filter(c => c.status === 'ACTIVE').reduce((sum, c) => sum + c.monthlyFee, 0),
    }

    const formatDate = (d: string | null) => d ? new Date(d).toLocaleDateString('id-ID') : '-'
    const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n)

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Users className="h-8 w-8" />
                        Customers
                    </h1>
                    <p className="text-muted-foreground">Manage hotspot and PPPoE subscribers</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    {stats.isolated > 0 && (
                        <Button variant="outline" asChild>
                            <Link href="/dashboard/customers/isolated">
                                <BanIcon className="mr-2 h-4 w-4 text-amber-500" />
                                Isolated ({stats.isolated})
                            </Link>
                        </Button>
                    )}
                    <Button onClick={() => { if (routers.length) setForm(f => ({ ...f, routerId: routers[0].id })); setIsAddOpen(true) }}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Customer
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-5">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.total}</div>
                        <p className="text-xs text-muted-foreground">All subscribers</p>
                    </CardContent>
                </Card>
                <Card className="border-green-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active</CardTitle>
                        <UserCheck className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{stats.active}</div>
                        <p className="text-xs text-muted-foreground">Online & paid</p>
                    </CardContent>
                </Card>
                <Card className="border-amber-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Isolated</CardTitle>
                        <BanIcon className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-amber-600">{stats.isolated}</div>
                        <p className="text-xs text-muted-foreground">Pending payment</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Expired</CardTitle>
                        <UserX className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-600">{stats.expired}</div>
                        <p className="text-xs text-muted-foreground">Inactive</p>
                    </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border-emerald-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Monthly Revenue</CardTitle>
                        <DollarSign className="h-4 w-4 text-emerald-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-emerald-600">{formatCurrency(stats.revenue)}</div>
                        <p className="text-xs text-muted-foreground">From active customers</p>
                    </CardContent>
                </Card>
            </div>

            {/* Tabs & Filters */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <div className="flex items-center justify-between flex-wrap gap-4">
                    <TabsList>
                        <TabsTrigger value="all">All ({stats.total})</TabsTrigger>
                        <TabsTrigger value="active" className="gap-1">
                            <UserCheck className="h-3 w-3" />Active ({stats.active})
                        </TabsTrigger>
                        <TabsTrigger value="isolated" className="gap-1">
                            <BanIcon className="h-3 w-3" />Isolated ({stats.isolated})
                        </TabsTrigger>
                        <TabsTrigger value="expired" className="gap-1">
                            Expired ({stats.expired})
                        </TabsTrigger>
                    </TabsList>
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input placeholder="Search customer..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 w-[220px]" />
                        </div>
                        <Select value={selectedType} onValueChange={setSelectedType}>
                            <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Types</SelectItem>
                                <SelectItem value="HOTSPOT">Hotspot</SelectItem>
                                <SelectItem value="PPPOE">PPPoE</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                            <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Routers" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Routers</SelectItem>
                                {routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <TabsContent value={activeTab} className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Customer List</CardTitle>
                            <CardDescription>{filtered.length} customer(s)</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-12">
                                    <Users className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                                    <h3 className="text-lg font-semibold">No customers found</h3>
                                    <p className="text-muted-foreground mb-4">Start by adding your first customer</p>
                                    <Button onClick={() => setIsAddOpen(true)}><Plus className="mr-2 h-4 w-4" />Add Customer</Button>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Customer</TableHead>
                                            <TableHead>Type</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Profile</TableHead>
                                            <TableHead>Monthly Fee</TableHead>
                                            <TableHead>Expired</TableHead>
                                            <TableHead>Router</TableHead>
                                            <TableHead className="w-[60px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filtered.map(c => (
                                            <TableRow key={c.id}>
                                                <TableCell>
                                                    <div>
                                                        <div className="font-medium">{c.name || c.username}</div>
                                                        <div className="text-sm text-muted-foreground">@{c.username}</div>
                                                        {c.phone && <div className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</div>}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className={`flex items-center gap-1 ${typeConfig[c.type]?.color}`}>
                                                        {typeConfig[c.type]?.icon}
                                                        <span className="text-sm">{c.type}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge className={`${statusConfig[c.status]?.color} text-white gap-1`}>
                                                        {statusConfig[c.status]?.icon}
                                                        {c.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <div>
                                                        <span className="font-medium">{c.profileName}</span>
                                                        {c.rateLimit && <p className="text-xs text-muted-foreground">{c.rateLimit}</p>}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-medium">{formatCurrency(c.monthlyFee)}</TableCell>
                                                <TableCell className="text-muted-foreground">{formatDate(c.expiredAt)}</TableCell>
                                                <TableCell><Badge variant="secondary">{c.routerName}</Badge></TableCell>
                                                <TableCell>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                <MoreHorizontal className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem><Edit className="mr-2 h-4 w-4" />Edit</DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            {c.status === 'ACTIVE' ? (
                                                                <DropdownMenuItem onClick={() => handleIsolate(c.id)} className="text-amber-600">
                                                                    <BanIcon className="mr-2 h-4 w-4" />Isolate
                                                                </DropdownMenuItem>
                                                            ) : (
                                                                <DropdownMenuItem onClick={() => handleEnable(c.id)} className="text-green-600">
                                                                    <UserCheck className="mr-2 h-4 w-4" />Enable
                                                                </DropdownMenuItem>
                                                            )}
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem onClick={() => setDeleteCustomerId(c.id)} className="text-destructive">
                                                                <Trash className="mr-2 h-4 w-4" />Delete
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

            {/* Add Dialog */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent className="sm:max-w-[600px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Add Customer</DialogTitle>
                        <DialogDescription>Create a new hotspot or PPPoE subscriber</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleAdd}>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Router *</Label>
                                    <Select value={form.routerId} onValueChange={v => {
                                        setForm(f => ({ ...f, routerId: v, profileName: '' }))
                                        fetchProfiles(v, form.type)
                                    }}>
                                        <SelectTrigger><SelectValue placeholder="Select router" /></SelectTrigger>
                                        <SelectContent>{routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Type *</Label>
                                    <Select value={form.type} onValueChange={v => {
                                        setForm(f => ({ ...f, type: v, profileName: '' }))
                                        if (form.routerId) fetchProfiles(form.routerId, v)
                                    }}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="PPPOE"><div className="flex items-center gap-2"><Network className="h-4 w-4 text-blue-500" />PPPoE</div></SelectItem>
                                            <SelectItem value="HOTSPOT"><div className="flex items-center gap-2"><Wifi className="h-4 w-4 text-orange-500" />Hotspot</div></SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2"><Label>Username *</Label><Input value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} placeholder="customer01" /></div>
                                <div className="space-y-2"><Label>Password *</Label><Input value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} placeholder="password" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2"><Label>Full Name</Label><Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="John Doe" /></div>
                                <div className="space-y-2"><Label>Phone</Label><Input value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="081234567890" /></div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Profile</Label>
                                    <Select value={form.profileName} onValueChange={v => setForm(f => ({ ...f, profileName: v }))} disabled={!form.routerId || isFetchingProfiles}>
                                        <SelectTrigger>
                                            {isFetchingProfiles ? (
                                                <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Loading...</span>
                                            ) : (
                                                <SelectValue placeholder="Select profile" />
                                            )}
                                        </SelectTrigger>
                                        <SelectContent>
                                            {profiles.length === 0 ? (
                                                <SelectItem value="_none" disabled>{form.routerId ? 'No profiles found' : 'Select router first'}</SelectItem>
                                            ) : (
                                                profiles.map(p => <SelectItem key={p.id} value={p.name}>{p.name}</SelectItem>)
                                            )}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2"><Label>Monthly Fee (IDR)</Label><Input type="number" value={form.monthlyFee} onChange={e => setForm(f => ({ ...f, monthlyFee: parseInt(e.target.value) || 0 }))} placeholder="100000" /></div>
                            </div>
                            <div className="space-y-2"><Label>Address</Label><Input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Jl. Example No. 123" /></div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
                            <Button type="submit" disabled={isSubmitting}>{isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : <><Plus className="mr-2 h-4 w-4" />Create</>}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Dialog */}
            <ConfirmDialog
                open={!!deleteCustomerId}
                onOpenChange={(open) => !open && setDeleteCustomerId(null)}
                title="Delete Customer"
                description="Are you sure you want to delete this customer? This action cannot be undone."
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteCustomerId) handleDelete(deleteCustomerId) }}
            />
        </div>
    )
}
