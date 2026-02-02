'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import {
    BanIcon, RefreshCw, Search, Loader2, UserCheck, Phone, Wifi, Network,
    ArrowLeft, Calendar, DollarSign, Clock, AlertTriangle, CheckCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { toast } from 'sonner'

interface Customer {
    id: string
    username: string
    name: string | null
    phone: string | null
    type: string
    status: string
    profileName: string
    monthlyFee: number
    isolatedAt: string | null
    routerName: string
    routerId: string
}

interface RouterOption { id: string; name: string }

export default function IsolatedCustomersPage() {
    const [customers, setCustomers] = useState<Customer[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [enablingId, setEnablingId] = useState<string | null>(null)
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

    const fetchRouters = useCallback(async () => {
        const res = await fetch('/api/routers')
        if (res.ok) {
            const data = await res.json()
            setRouters(data.map((r: { id: string; name: string }) => ({ id: r.id, name: r.name })))
        }
    }, [])

    const fetchCustomers = useCallback(async () => {
        const params = new URLSearchParams()
        params.set('status', 'ISOLATED')
        if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
        const res = await fetch(`/api/customers?${params}`)
        if (res.ok) {
            const data = await res.json()
            setCustomers(data.customers || [])
        }
        setIsLoading(false)
        setIsRefreshing(false)
    }, [selectedRouter])

    useEffect(() => { fetchRouters() }, [fetchRouters])
    useEffect(() => { setIsLoading(true); fetchCustomers() }, [fetchCustomers])

    const handleRefresh = () => { setIsRefreshing(true); fetchCustomers() }

    const handleEnable = async (id: string) => {
        setEnablingId(id)
        const res = await fetch('/api/customers', {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, action: 'enable' }),
        })
        if (res.ok) {
            toast.success('Customer enabled successfully')
            setCustomers(c => c.filter(x => x.id !== id))
        } else {
            toast.error('Failed to enable customer')
        }
        setEnablingId(null)
    }

    const handleEnableAll = async () => {
        const ids = selectedIds.size > 0 ? Array.from(selectedIds) : customers.map(c => c.id)
        let success = 0
        for (const id of ids) {
            const res = await fetch('/api/customers', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, action: 'enable' }),
            })
            if (res.ok) success++
        }
        toast.success(`Enabled ${success} customer(s)`)
        setSelectedIds(new Set())
        fetchCustomers()
    }

    const toggleSelect = (id: string) => {
        const newSet = new Set(selectedIds)
        if (newSet.has(id)) newSet.delete(id)
        else newSet.add(id)
        setSelectedIds(newSet)
    }

    const toggleSelectAll = () => {
        if (selectedIds.size === filtered.length) {
            setSelectedIds(new Set())
        } else {
            setSelectedIds(new Set(filtered.map(c => c.id)))
        }
    }

    const filtered = customers.filter(c => {
        return c.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (c.phone || '').includes(searchQuery)
    })

    const formatCurrency = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n)

    const daysIsolated = (d: string | null) => {
        if (!d) return 0
        return Math.floor((Date.now() - new Date(d).getTime()) / (1000 * 60 * 60 * 24))
    }

    const totalPending = filtered.reduce((sum, c) => sum + c.monthlyFee, 0)

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" asChild>
                        <Link href="/dashboard/customers"><ArrowLeft className="h-5 w-5" /></Link>
                    </Button>
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                            <BanIcon className="h-8 w-8 text-amber-500" />
                            Isolated Customers
                        </h1>
                        <p className="text-muted-foreground">Customers pending payment or temporarily disabled</p>
                    </div>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    {filtered.length > 0 && (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button variant="default" className="bg-green-600 hover:bg-green-700">
                                    <CheckCircle className="mr-2 h-4 w-4" />
                                    Enable {selectedIds.size > 0 ? `Selected (${selectedIds.size})` : 'All'}
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <AlertDialogHeader>
                                    <AlertDialogTitle>Enable Customers?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                        This will enable {selectedIds.size > 0 ? selectedIds.size : filtered.length} customer(s) and
                                        restore their internet access. Make sure they have paid their bills.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={handleEnableAll} className="bg-green-600 hover:bg-green-700">
                                        Enable Customers
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-amber-600/5">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Isolated Customers</CardTitle>
                        <BanIcon className="h-4 w-4 text-amber-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-amber-600">{filtered.length}</div>
                        <p className="text-xs text-muted-foreground">Pending enablement</p>
                    </CardContent>
                </Card>
                <Card className="border-red-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Pending Revenue</CardTitle>
                        <DollarSign className="h-4 w-4 text-red-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-red-600">{formatCurrency(totalPending)}</div>
                        <p className="text-xs text-muted-foreground">Unpaid monthly fees</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Selected</CardTitle>
                        <CheckCircle className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{selectedIds.size}</div>
                        <p className="text-xs text-muted-foreground">Ready to enable</p>
                    </CardContent>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input placeholder="Search customer..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 w-[250px]" />
                    </div>
                    <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                        <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Routers" /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Routers</SelectItem>
                            {routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Table */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                        Isolated Customer List
                    </CardTitle>
                    <CardDescription>{filtered.length} customer(s) waiting for action</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-12">
                            <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-4" />
                            <h3 className="text-lg font-semibold">All Clear!</h3>
                            <p className="text-muted-foreground mb-4">No isolated customers at the moment</p>
                            <Button variant="outline" asChild>
                                <Link href="/dashboard/customers"><ArrowLeft className="mr-2 h-4 w-4" />Back to Customers</Link>
                            </Button>
                        </div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[50px]">
                                        <input type="checkbox" checked={selectedIds.size === filtered.length && filtered.length > 0} onChange={toggleSelectAll} className="h-4 w-4 rounded border-gray-300" />
                                    </TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Profile</TableHead>
                                    <TableHead>Monthly Fee</TableHead>
                                    <TableHead>Days Isolated</TableHead>
                                    <TableHead>Router</TableHead>
                                    <TableHead className="w-[100px]">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filtered.map(c => (
                                    <TableRow key={c.id} className={selectedIds.has(c.id) ? 'bg-muted/50' : ''}>
                                        <TableCell>
                                            <input type="checkbox" checked={selectedIds.has(c.id)} onChange={() => toggleSelect(c.id)} className="h-4 w-4 rounded border-gray-300" />
                                        </TableCell>
                                        <TableCell>
                                            <div>
                                                <div className="font-medium">{c.name || c.username}</div>
                                                <div className="text-sm text-muted-foreground">@{c.username}</div>
                                                {c.phone && <div className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="h-3 w-3" />{c.phone}</div>}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className={`flex items-center gap-1 ${c.type === 'HOTSPOT' ? 'text-orange-500' : 'text-blue-500'}`}>
                                                {c.type === 'HOTSPOT' ? <Wifi className="h-4 w-4" /> : <Network className="h-4 w-4" />}
                                                <span className="text-sm">{c.type}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="font-medium">{c.profileName}</TableCell>
                                        <TableCell className="font-medium">{formatCurrency(c.monthlyFee)}</TableCell>
                                        <TableCell>
                                            <Badge variant={daysIsolated(c.isolatedAt) > 7 ? 'destructive' : 'secondary'} className="gap-1">
                                                <Clock className="h-3 w-3" />
                                                {daysIsolated(c.isolatedAt)} days
                                            </Badge>
                                        </TableCell>
                                        <TableCell><Badge variant="secondary">{c.routerName}</Badge></TableCell>
                                        <TableCell>
                                            <Button size="sm" variant="outline" className="text-green-600 border-green-600 hover:bg-green-50" onClick={() => handleEnable(c.id)} disabled={enablingId === c.id}>
                                                {enablingId === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <><UserCheck className="h-4 w-4 mr-1" />Enable</>}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
