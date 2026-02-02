'use client'

import { useState, useEffect, useCallback } from 'react'
import { Shield, RefreshCw, Search, Gauge, MoreHorizontal, Loader2, Plus, Trash, Pencil, Router } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface PPPoEProfile {
    id: string; name: string; localAddress: string; remoteAddress: string; rateLimit: string
    onlyOne: string; sessionTimeout: string; idleTimeout: string; routerName: string; routerId: string
}
interface RouterOption { id: string; name: string }

function parseRateLimit(r: string) { if (!r) return { upload: '-', download: '-' }; const p = r.split('/'); return { upload: p[0] || '-', download: p[1] || p[0] || '-' } }
function formatSpeed(s: string) { if (!s || s === '-' || s === '0') return 'Unlimited'; const n = parseInt(s); if (isNaN(n)) return s; if (n >= 1000000) return `${(n / 1000000).toFixed(0)}M`; if (n >= 1000) return `${(n / 1000).toFixed(0)}K`; return s }

export default function PPPoEProfilesPage() {
    const [profiles, setProfiles] = useState<PPPoEProfile[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [actionIds, setActionIds] = useState<Set<string>>(new Set())
    const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
    const [isSaving, setIsSaving] = useState(false)
    const [editingProfile, setEditingProfile] = useState<PPPoEProfile | null>(null)
    const [formData, setFormData] = useState({ name: '', localAddress: '', remoteAddress: '', rateLimit: '', sessionTimeout: '', idleTimeout: '', onlyOne: 'default', routerId: '' })

    const fetchRouters = useCallback(async () => {
        const res = await fetch('/api/routers'); if (!res.ok) return
        const data = await res.json()
        const r = data.filter((x: any) => x.pppoeEnabled).map((x: any) => ({ id: x.id, name: x.name }))
        setRouters(r); if (r.length && !formData.routerId) setFormData(p => ({ ...p, routerId: r[0].id }))
    }, [formData.routerId])

    const fetchProfiles = useCallback(async () => {
        const url = selectedRouter !== 'all' ? `/api/pppoe/profiles?routerId=${selectedRouter}` : '/api/pppoe/profiles'
        const res = await fetch(url); if (res.ok) { const d = await res.json(); setProfiles(d.profiles || []) }
        setIsLoading(false); setIsRefreshing(false)
    }, [selectedRouter])

    useEffect(() => { fetchRouters() }, [fetchRouters])
    useEffect(() => { setIsLoading(true); fetchProfiles() }, [fetchProfiles])

    const handleRefresh = () => { setIsRefreshing(true); fetchProfiles() }

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault(); if (!formData.name || !formData.routerId) { toast.error('Fill required fields'); return }
        setIsSaving(true)
        const res = await fetch('/api/pppoe/profiles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(formData) })
        if (res.ok) { toast.success('Profile created'); setIsAddDialogOpen(false); setFormData({ name: '', localAddress: '', remoteAddress: '', rateLimit: '', sessionTimeout: '', idleTimeout: '', onlyOne: 'default', routerId: routers[0]?.id || '' }); fetchProfiles() }
        else { const r = await res.json(); toast.error(r.error || 'Failed') }
        setIsSaving(false)
    }

    const handleEdit = async (e: React.FormEvent) => {
        e.preventDefault(); if (!editingProfile) return; setIsSaving(true)
        const res = await fetch('/api/pppoe/profiles', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ routerId: editingProfile.routerId, profileId: editingProfile.id, rateLimit: formData.rateLimit, sessionTimeout: formData.sessionTimeout, idleTimeout: formData.idleTimeout }) })
        if (res.ok) { toast.success('Updated'); setIsEditDialogOpen(false); fetchProfiles() } else toast.error('Failed')
        setIsSaving(false)
    }

    const [deleteProfile, setDeleteProfile] = useState<PPPoEProfile | null>(null)

    const handleDelete = async (p: PPPoEProfile) => {
        if (p.name === 'default') { toast.error('Cannot delete default'); return }
        setActionIds(s => new Set(s).add(p.id))
        const res = await fetch('/api/pppoe/profiles', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ routerId: p.routerId, profileId: p.id }) })
        if (res.ok) { toast.success('Deleted'); setProfiles(x => x.filter(y => y.id !== p.id)) } else toast.error('Failed')
        setActionIds(s => { const n = new Set(s); n.delete(p.id); return n })
        setDeleteProfile(null)
    }

    const openEdit = (p: PPPoEProfile) => { setEditingProfile(p); setFormData({ name: p.name, localAddress: p.localAddress, remoteAddress: p.remoteAddress, rateLimit: p.rateLimit, sessionTimeout: p.sessionTimeout, idleTimeout: p.idleTimeout, onlyOne: p.onlyOne, routerId: p.routerId }); setIsEditDialogOpen(true) }
    const filtered = profiles.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="text-3xl font-bold flex items-center gap-2"><Shield className="h-8 w-8" />PPPoE Profiles</h1><p className="text-muted-foreground">Manage rate limits</p></div>
                <div className="flex gap-2"><Button variant="outline" onClick={handleRefresh} disabled={isRefreshing}><RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />Refresh</Button><Button onClick={() => setIsAddDialogOpen(true)}><Plus className="mr-2 h-4 w-4" />Add</Button></div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">Total</CardTitle><Shield className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{profiles.length}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">With Limits</CardTitle><Gauge className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{profiles.filter(p => p.rateLimit).length}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm font-medium">Routers</CardTitle><Router className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{routers.length}</div></CardContent></Card>
            </div>
            <div className="flex gap-4">
                <div className="relative flex-1 max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Search..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10" /></div>
                <Select value={selectedRouter} onValueChange={setSelectedRouter}><SelectTrigger className="w-[200px]"><SelectValue placeholder="All" /></SelectTrigger><SelectContent><SelectItem value="all">All Routers</SelectItem>{routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select>
            </div>
            <Card>
                <CardHeader><CardTitle>Profiles</CardTitle><CardDescription>{filtered.length} profiles</CardDescription></CardHeader>
                <CardContent>
                    {isLoading ? <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div> : filtered.length === 0 ? <div className="text-center py-12"><Shield className="mx-auto h-12 w-12 text-muted-foreground mb-4" /><h3>No profiles</h3></div> : (
                        <Table><TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Rate Limit</TableHead><TableHead>Local</TableHead><TableHead>Remote</TableHead><TableHead>Router</TableHead><TableHead className="w-[50px]"></TableHead></TableRow></TableHeader>
                            <TableBody>{filtered.map(p => {
                                const r = parseRateLimit(p.rateLimit); return (
                                    <TableRow key={`${p.routerId}-${p.id}`}>
                                        <TableCell><div className="flex items-center gap-2"><Shield className="h-4 w-4 text-muted-foreground" /><span className="font-medium">{p.name}</span>{p.name === 'default' && <Badge variant="secondary">Default</Badge>}</div></TableCell>
                                        <TableCell>{p.rateLimit ? <div className="text-xs"><div className="text-blue-600">↑{formatSpeed(r.upload)}</div><div className="text-green-600">↓{formatSpeed(r.download)}</div></div> : <Badge variant="outline">Unlimited</Badge>}</TableCell>
                                        <TableCell className="font-mono text-sm">{p.localAddress || '-'}</TableCell><TableCell className="font-mono text-sm">{p.remoteAddress || '-'}</TableCell>
                                        <TableCell><Badge variant="secondary">{p.routerName}</Badge></TableCell>
                                        <TableCell><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => openEdit(p)}><Pencil className="mr-2 h-4 w-4" />Edit</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onClick={() => p.name !== 'default' && setDeleteProfile(p)} disabled={actionIds.has(p.id) || p.name === 'default'} className="text-destructive"><Trash className="mr-2 h-4 w-4" />Delete</DropdownMenuItem></DropdownMenuContent></DropdownMenu></TableCell>
                                    </TableRow>
                                )
                            })}</TableBody></Table>
                    )}
                </CardContent>
            </Card>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}><DialogContent><DialogHeader><DialogTitle>Add Profile</DialogTitle></DialogHeader><form onSubmit={handleAdd}><div className="grid gap-4 py-4"><div><Label>Router</Label><Select value={formData.routerId} onValueChange={v => setFormData(p => ({ ...p, routerId: v }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select></div><div><Label>Name *</Label><Input value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} required /></div><div><Label>Rate Limit</Label><Input placeholder="5M/10M" value={formData.rateLimit} onChange={e => setFormData(p => ({ ...p, rateLimit: e.target.value }))} /></div></div><DialogFooter><Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button><Button type="submit" disabled={isSaving}>{isSaving ? 'Creating...' : 'Create'}</Button></DialogFooter></form></DialogContent></Dialog>
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}><DialogContent><DialogHeader><DialogTitle>Edit: {editingProfile?.name}</DialogTitle></DialogHeader><form onSubmit={handleEdit}><div className="grid gap-4 py-4"><div><Label>Rate Limit</Label><Input value={formData.rateLimit} onChange={e => setFormData(p => ({ ...p, rateLimit: e.target.value }))} /></div></div><DialogFooter><Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>Cancel</Button><Button type="submit" disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</Button></DialogFooter></form></DialogContent></Dialog>
            <ConfirmDialog
                open={!!deleteProfile}
                onOpenChange={(open) => !open && setDeleteProfile(null)}
                title="Delete Profile"
                description={`Are you sure you want to delete "${deleteProfile?.name}"?`}
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteProfile) handleDelete(deleteProfile) }}
            />
        </div>
    )
}
