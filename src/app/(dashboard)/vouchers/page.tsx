'use client'

import { useState, useEffect, useCallback } from 'react'
import { Ticket, RefreshCw, Search, Plus, Trash, Printer, Copy, Check, Loader2, Clock, Zap, Archive } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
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
import { toast } from 'sonner'

interface Voucher {
    id: string
    code: string
    status: string
    profileName: string
    profileId: string
    rateLimit: string | null
    validity: number
    routerName: string
    routerId: string
    usedAt: string | null
    usedBy: string | null
    expiredAt: string | null
    batchId: string | null
    createdAt: string
}

interface RouterOption {
    id: string
    name: string
}

interface MikroTikProfile {
    id: string
    name: string
    rateLimit?: string
}

const statusColors: Record<string, string> = {
    UNUSED: 'bg-green-500',
    ACTIVE: 'bg-blue-500',
    USED: 'bg-gray-500',
    EXPIRED: 'bg-red-500',
}

export default function VouchersPage() {
    const [vouchers, setVouchers] = useState<Voucher[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [mikrotikProfiles, setMikrotikProfiles] = useState<MikroTikProfile[]>([])
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [isGenerateOpen, setIsGenerateOpen] = useState(false)
    const [isGenerating, setIsGenerating] = useState(false)
    const [isFetchingProfiles, setIsFetchingProfiles] = useState(false)
    const [copiedId, setCopiedId] = useState<string | null>(null)
    const [activeTab, setActiveTab] = useState('all')
    const [generateForm, setGenerateForm] = useState({
        routerId: '',
        profileName: '',
        quantity: 10,
        codeLength: 8,
        prefix: '',
        validity: 30,
    })

    const fetchRouters = useCallback(async () => {
        try {
            const res = await fetch('/api/routers')
            if (!res.ok) return
            const data = await res.json()
            const hotspotRouters = data.filter((x: { hotspotEnabled: boolean }) => x.hotspotEnabled)
            setRouters(hotspotRouters.map((x: { id: string; name: string }) => ({
                id: x.id,
                name: x.name,
            })))
        } catch (error) {
            console.error('Error fetching routers:', error)
        }
    }, [])

    const fetchMikrotikProfiles = useCallback(async (routerId: string) => {
        if (!routerId) return
        setIsFetchingProfiles(true)
        try {
            const res = await fetch(`/api/hotspot/profiles?routerId=${routerId}`)
            if (res.ok) {
                const data = await res.json()
                setMikrotikProfiles(data.profiles || [])
            }
        } catch (error) {
            console.error('Error fetching profiles:', error)
        } finally {
            setIsFetchingProfiles(false)
        }
    }, [])

    const fetchVouchers = useCallback(async () => {
        try {
            const params = new URLSearchParams()
            if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
            const res = await fetch(`/api/vouchers?${params}`)
            if (res.ok) {
                const data = await res.json()
                setVouchers(data.vouchers || [])
            }
        } catch (error) {
            console.error('Error fetching vouchers:', error)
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
        fetchVouchers()
    }, [fetchVouchers])

    useEffect(() => {
        if (generateForm.routerId) {
            fetchMikrotikProfiles(generateForm.routerId)
        }
    }, [generateForm.routerId, fetchMikrotikProfiles])

    const handleRefresh = () => {
        setIsRefreshing(true)
        fetchVouchers()
    }

    const openGenerateDialog = () => {
        if (routers.length > 0) {
            setGenerateForm(prev => ({ ...prev, routerId: routers[0].id }))
        }
        setIsGenerateOpen(true)
    }

    const handleGenerate = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!generateForm.routerId || !generateForm.profileName) {
            toast.error('Please select router and profile')
            return
        }

        setIsGenerating(true)
        try {
            const res = await fetch('/api/vouchers/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    routerId: generateForm.routerId,
                    profileName: generateForm.profileName,
                    quantity: generateForm.quantity,
                    codeLength: generateForm.codeLength,
                    prefix: generateForm.prefix,
                    validity: generateForm.validity,
                }),
            })

            const result = await res.json()
            if (res.ok) {
                toast.success(`Generated ${result.count} vouchers`)
                setIsGenerateOpen(false)
                setGenerateForm(prev => ({ ...prev, profileName: '', prefix: '' }))
                fetchVouchers()
            } else {
                toast.error(result.error || 'Failed to generate vouchers')
            }
        } catch (error) {
            toast.error('Failed to generate vouchers')
        } finally {
            setIsGenerating(false)
        }
    }

    const [deleteVoucherId, setDeleteVoucherId] = useState<string | null>(null)
    const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false)

    const handleDelete = async (id: string) => {
        try {
            const res = await fetch('/api/vouchers', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            })
            if (res.ok) {
                toast.success('Voucher deleted')
                setVouchers(v => v.filter(x => x.id !== id))
            }
        } catch (error) {
            toast.error('Failed to delete')
        }
        setDeleteVoucherId(null)
    }

    const handleDeleteUnused = async () => {
        try {
            const res = await fetch('/api/vouchers', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ deleteAll: true }),
            })
            if (res.ok) {
                toast.success('Deleted all unused vouchers')
                fetchVouchers()
            }
        } catch (error) {
            toast.error('Failed to delete')
        }
        setShowDeleteAllConfirm(false)
    }

    const copyCode = (code: string, id: string) => {
        navigator.clipboard.writeText(code)
        setCopiedId(id)
        setTimeout(() => setCopiedId(null), 2000)
        toast.success('Copied to clipboard')
    }

    const printVouchers = () => {
        const unused = filtered.filter(v => v.status === 'UNUSED')
        const html = `
            <html>
            <head>
                <title>Vouchers - Print</title>
                <style>
                    * { box-sizing: border-box; }
                    body { font-family: 'Segoe UI', sans-serif; padding: 20px; background: #fff; }
                    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; }
                    .voucher { 
                        border: 2px dashed #333; 
                        border-radius: 12px; 
                        padding: 20px; 
                        text-align: center;
                        background: linear-gradient(135deg, #f5f5f5, #fff);
                    }
                    .code { 
                        font-size: 22px; 
                        font-weight: bold; 
                        letter-spacing: 4px; 
                        margin: 10px 0;
                        font-family: monospace;
                    }
                    .profile { font-size: 14px; color: #666; margin-bottom: 5px; }
                    .validity { font-size: 12px; color: #888; }
                    .logo { font-size: 10px; color: #999; margin-top: 8px; }
                    @media print { body { padding: 0; } }
                </style>
            </head>
            <body>
                <div class="grid">
                    ${unused.map(v => `
                        <div class="voucher">
                            <div class="profile">${v.profileName}</div>
                            <div class="code">${v.code}</div>
                            <div class="validity">${v.validity} hari</div>
                            <div class="logo">WiFi Voucher</div>
                        </div>
                    `).join('')}
                </div>
            </body>
            </html>
        `
        const w = window.open('', '_blank')
        if (w) {
            w.document.write(html)
            w.document.close()
            w.print()
        }
    }

    const filtered = vouchers.filter(v => {
        const matchSearch = v.code.toLowerCase().includes(searchQuery.toLowerCase())
        if (activeTab === 'unused') return matchSearch && v.status === 'UNUSED'
        if (activeTab === 'active') return matchSearch && v.status === 'ACTIVE'
        if (activeTab === 'used') return matchSearch && (v.status === 'USED' || v.status === 'EXPIRED')
        return matchSearch
    })

    const stats = {
        total: vouchers.length,
        unused: vouchers.filter(v => v.status === 'UNUSED').length,
        active: vouchers.filter(v => v.status === 'ACTIVE').length,
        used: vouchers.filter(v => v.status === 'USED' || v.status === 'EXPIRED').length,
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                        <Ticket className="h-8 w-8" />
                        Vouchers
                    </h1>
                    <p className="text-muted-foreground">Generate and manage hotspot vouchers</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
                        <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                    <Button variant="outline" onClick={printVouchers} disabled={stats.unused === 0}>
                        <Printer className="mr-2 h-4 w-4" />
                        Print ({stats.unused})
                    </Button>
                    <Button onClick={openGenerateDialog}>
                        <Plus className="mr-2 h-4 w-4" />
                        Generate
                    </Button>
                </div>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Vouchers</CardTitle>
                        <Ticket className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.total}</div>
                        <p className="text-xs text-muted-foreground">All vouchers</p>
                    </CardContent>
                </Card>
                <Card className="border-green-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Unused</CardTitle>
                        <Zap className="h-4 w-4 text-green-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-green-600">{stats.unused}</div>
                        <p className="text-xs text-muted-foreground">Ready to use</p>
                    </CardContent>
                </Card>
                <Card className="border-blue-500/20">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Active</CardTitle>
                        <Clock className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold text-blue-600">{stats.active}</div>
                        <p className="text-xs text-muted-foreground">Currently in use</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Used/Expired</CardTitle>
                        <Archive className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.used}</div>
                        <p className="text-xs text-muted-foreground">Completed</p>
                    </CardContent>
                </Card>
            </div>

            {/* Tabs & Filters */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <div className="flex items-center justify-between flex-wrap gap-4">
                    <TabsList>
                        <TabsTrigger value="all" className="gap-2">
                            All ({stats.total})
                        </TabsTrigger>
                        <TabsTrigger value="unused" className="gap-2">
                            <Zap className="h-3 w-3" />
                            Unused ({stats.unused})
                        </TabsTrigger>
                        <TabsTrigger value="active" className="gap-2">
                            <Clock className="h-3 w-3" />
                            Active ({stats.active})
                        </TabsTrigger>
                        <TabsTrigger value="used" className="gap-2">
                            Used ({stats.used})
                        </TabsTrigger>
                    </TabsList>
                    <div className="flex items-center gap-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search code..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="pl-10 w-[200px]"
                            />
                        </div>
                        <Select value={selectedRouter} onValueChange={setSelectedRouter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="All Routers" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Routers</SelectItem>
                                {routers.map(r => (
                                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {stats.unused > 0 && (
                            <Button variant="destructive" size="sm" onClick={handleDeleteUnused}>
                                <Trash className="mr-2 h-4 w-4" />
                                Delete Unused
                            </Button>
                        )}
                    </div>
                </div>

                {/* Table */}
                <TabsContent value={activeTab} className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Voucher List</CardTitle>
                            <CardDescription>{filtered.length} voucher(s) found</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="flex justify-center py-12">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : filtered.length === 0 ? (
                                <div className="text-center py-12">
                                    <Ticket className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                                    <h3 className="text-lg font-semibold">No vouchers found</h3>
                                    <p className="text-muted-foreground mb-4">Get started by generating your first vouchers</p>
                                    <Button onClick={openGenerateDialog}>
                                        <Plus className="mr-2 h-4 w-4" />
                                        Generate Vouchers
                                    </Button>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Code</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Profile</TableHead>
                                            <TableHead>Validity</TableHead>
                                            <TableHead>Used By</TableHead>
                                            <TableHead>Router</TableHead>
                                            <TableHead className="w-[60px]"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filtered.map(v => (
                                            <TableRow key={v.id}>
                                                <TableCell>
                                                    <div className="flex items-center gap-2">
                                                        <code className="text-lg font-bold tracking-widest bg-muted px-2 py-1 rounded">
                                                            {v.code}
                                                        </code>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-7 w-7"
                                                            onClick={() => copyCode(v.code, v.id)}
                                                        >
                                                            {copiedId === v.id ? (
                                                                <Check className="h-3.5 w-3.5 text-green-500" />
                                                            ) : (
                                                                <Copy className="h-3.5 w-3.5" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge className={`${statusColors[v.status]} text-white`}>
                                                        {v.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <div>
                                                        <span className="font-medium">{v.profileName}</span>
                                                        {v.rateLimit && (
                                                            <p className="text-xs text-muted-foreground">{v.rateLimit}</p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>{v.validity} days</TableCell>
                                                <TableCell className="text-muted-foreground">
                                                    {v.usedBy || '-'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary">{v.routerName}</Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {v.status === 'UNUSED' && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-8 text-destructive hover:text-destructive"
                                                            onClick={() => setDeleteVoucherId(v.id)}
                                                        >
                                                            <Trash className="h-4 w-4" />
                                                        </Button>
                                                    )}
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

            {/* Generate Dialog */}
            <Dialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Ticket className="h-5 w-5" />
                            Generate Vouchers
                        </DialogTitle>
                        <DialogDescription>
                            Create new hotspot vouchers for your customers
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleGenerate}>
                        <div className="grid gap-5 py-4">
                            {/* Router Selection */}
                            <div className="grid gap-2">
                                <Label htmlFor="router">Router *</Label>
                                <Select
                                    value={generateForm.routerId}
                                    onValueChange={v => setGenerateForm(p => ({ ...p, routerId: v, profileName: '' }))}
                                >
                                    <SelectTrigger id="router">
                                        <SelectValue placeholder="Select router" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {routers.length === 0 ? (
                                            <SelectItem value="_none" disabled>No hotspot routers found</SelectItem>
                                        ) : (
                                            routers.map(r => (
                                                <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Profile Selection - from MikroTik */}
                            <div className="grid gap-2">
                                <Label htmlFor="profile">Hotspot Profile *</Label>
                                <Select
                                    value={generateForm.profileName}
                                    onValueChange={v => setGenerateForm(p => ({ ...p, profileName: v }))}
                                    disabled={!generateForm.routerId || isFetchingProfiles}
                                >
                                    <SelectTrigger id="profile">
                                        {isFetchingProfiles ? (
                                            <span className="flex items-center gap-2">
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                                Loading profiles...
                                            </span>
                                        ) : (
                                            <SelectValue placeholder="Select profile from MikroTik" />
                                        )}
                                    </SelectTrigger>
                                    <SelectContent>
                                        {mikrotikProfiles.length === 0 ? (
                                            <SelectItem value="_none" disabled>
                                                {generateForm.routerId ? 'No profiles found' : 'Select router first'}
                                            </SelectItem>
                                        ) : (
                                            mikrotikProfiles.map(p => (
                                                <SelectItem key={p.id} value={p.name}>
                                                    {p.name}
                                                    {p.rateLimit && ` (${p.rateLimit})`}
                                                </SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                                <p className="text-xs text-muted-foreground">
                                    Profile from MikroTik hotspot user-profile
                                </p>
                            </div>

                            {/* Quantity & Validity */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="quantity">Quantity</Label>
                                    <Input
                                        id="quantity"
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={generateForm.quantity}
                                        onChange={e => setGenerateForm(p => ({ ...p, quantity: parseInt(e.target.value) || 10 }))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="validity">Validity (days)</Label>
                                    <Input
                                        id="validity"
                                        type="number"
                                        min="1"
                                        max="365"
                                        value={generateForm.validity}
                                        onChange={e => setGenerateForm(p => ({ ...p, validity: parseInt(e.target.value) || 30 }))}
                                        className="w-full"
                                    />
                                </div>
                            </div>

                            {/* Code Length & Prefix */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="length">Code Length</Label>
                                    <Input
                                        id="length"
                                        type="number"
                                        min="6"
                                        max="12"
                                        value={generateForm.codeLength}
                                        onChange={e => setGenerateForm(p => ({ ...p, codeLength: parseInt(e.target.value) || 8 }))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="prefix">Prefix (optional)</Label>
                                    <Input
                                        id="prefix"
                                        placeholder="e.g., WIFI"
                                        maxLength={4}
                                        value={generateForm.prefix}
                                        onChange={e => setGenerateForm(p => ({ ...p, prefix: e.target.value.toUpperCase() }))}
                                        className="w-full"
                                    />
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsGenerateOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isGenerating || !generateForm.profileName}>
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Plus className="mr-2 h-4 w-4" />
                                        Generate {generateForm.quantity} Vouchers
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Single Voucher Confirmation */}
            <ConfirmDialog
                open={!!deleteVoucherId}
                onOpenChange={(open) => !open && setDeleteVoucherId(null)}
                title="Delete Voucher"
                description="Are you sure you want to delete this voucher?"
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteVoucherId) handleDelete(deleteVoucherId) }}
            />

            {/* Delete All Unused Confirmation */}
            <ConfirmDialog
                open={showDeleteAllConfirm}
                onOpenChange={setShowDeleteAllConfirm}
                title="Delete All Unused Vouchers"
                description="Are you sure you want to delete ALL unused vouchers? This action cannot be undone."
                confirmText="Delete All"
                variant="destructive"
                onConfirm={handleDeleteUnused}
            />
        </div>
    )
}
