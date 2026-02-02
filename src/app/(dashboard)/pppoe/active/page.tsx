'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Network, RefreshCw, Search, Clock, LogOut, Loader2, Router, Download, Upload, Activity, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface ActiveConnection {
    id: string; name: string; service: string; profile: string; callerID: string
    uptime: string; bytesIn: string; bytesOut: string; routerName: string; routerId: string
}
interface RouterOption { id: string; name: string }

function formatBytes(b: string | number) { const n = typeof b === 'string' ? parseInt(b) : b; if (isNaN(n) || n === 0) return '0 B'; const k = 1024; const s = ['B', 'KB', 'MB', 'GB', 'TB']; const i = Math.floor(Math.log(n) / Math.log(k)); return parseFloat((n / Math.pow(k, i)).toFixed(2)) + ' ' + s[i] }
function formatUptime(u: string) { if (!u || u === '0s') return 'Just now'; const w = u.match(/(\d+)w/)?.[1]; const d = u.match(/(\d+)d/)?.[1]; const h = u.match(/(\d+)h/)?.[1]; const m = u.match(/(\d+)m/)?.[1]; const p: string[] = []; if (w) p.push(`${w}w`); if (d) p.push(`${d}d`); if (h) p.push(`${h}h`); if (m) p.push(`${m}m`); return p.slice(0, 2).join(' ') || u }

export default function PPPoEActivePage() {
    const [connections, setConnections] = useState<ActiveConnection[]>([])
    const [routers, setRouters] = useState<RouterOption[]>([])
    const [selectedRouter, setSelectedRouter] = useState('all')
    const [searchQuery, setSearchQuery] = useState('')
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [disconnectingIds, setDisconnectingIds] = useState<Set<string>>(new Set())
    const [autoRefresh, setAutoRefresh] = useState(true)
    const [lastRefresh, setLastRefresh] = useState(new Date())
    const intervalRef = useRef<NodeJS.Timeout | null>(null)

    const fetchRouters = useCallback(async () => {
        const res = await fetch('/api/routers'); if (!res.ok) return
        const data = await res.json()
        setRouters(data.filter((r: any) => r.pppoeEnabled).map((r: any) => ({ id: r.id, name: r.name })))
    }, [])

    const fetchConnections = useCallback(async (silent = false) => {
        if (!silent) setIsRefreshing(true)
        try {
            const params = new URLSearchParams()
            if (selectedRouter !== 'all') params.set('routerId', selectedRouter)
            const res = await fetch(`/api/pppoe/secrets?${params}`)
            if (res.ok) {
                const data = await res.json()
                const active = (data.secrets || []).filter((s: any) => s.isActive).map((s: any) => ({
                    id: s.id, name: s.name, service: s.service, profile: s.profile, callerID: s.callerID,
                    uptime: s.uptime, bytesIn: s.bytesIn, bytesOut: s.bytesOut, routerName: s.routerName, routerId: s.routerId
                }))
                setConnections(active)
                setLastRefresh(new Date())
            }
        } catch (e) { console.error(e) }
        finally { setIsLoading(false); setIsRefreshing(false) }
    }, [selectedRouter])

    useEffect(() => { fetchRouters() }, [fetchRouters])
    useEffect(() => { setIsLoading(true); fetchConnections() }, [fetchConnections])
    useEffect(() => {
        if (autoRefresh) { intervalRef.current = setInterval(() => fetchConnections(true), 10000) }
        return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
    }, [autoRefresh, fetchConnections])

    const [disconnectConnection, setDisconnectConnection] = useState<ActiveConnection | null>(null)
    const [showDisconnectAllConfirm, setShowDisconnectAllConfirm] = useState(false)

    const handleDisconnect = async (c: ActiveConnection) => {
        setDisconnectingIds(s => new Set(s).add(c.id))
        try {
            const res = await fetch('/api/pppoe/secrets', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ routerId: c.routerId, name: c.name, isActive: true, disconnectOnly: true }) })
            if (res.ok) { toast.success(`Disconnected ${c.name}`); setConnections(x => x.filter(y => y.id !== c.id)) }
            else toast.error('Failed')
        } catch (e) { toast.error('Failed') }
        finally { setDisconnectingIds(s => { const n = new Set(s); n.delete(c.id); return n }) }
        setDisconnectConnection(null)
    }

    const handleDisconnectAll = async () => {
        for (const c of filtered) { await fetch('/api/pppoe/secrets', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ routerId: c.routerId, name: c.name, isActive: true, disconnectOnly: true }) }).catch(() => { }) }
        toast.success('Disconnected all'); fetchConnections()
        setShowDisconnectAllConfirm(false)
    }

    const filtered = connections.filter(c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.callerID.includes(searchQuery))
    const totalIn = connections.reduce((s, c) => s + (parseInt(c.bytesIn) || 0), 0)
    const totalOut = connections.reduce((s, c) => s + (parseInt(c.bytesOut) || 0), 0)

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div><h1 className="text-3xl font-bold flex items-center gap-2"><Activity className="h-8 w-8 text-green-500" />Active Connections</h1><p className="text-muted-foreground">Real-time PPPoE monitoring</p></div>
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2"><Switch id="auto" checked={autoRefresh} onCheckedChange={setAutoRefresh} /><Label htmlFor="auto" className="text-sm">Auto-refresh</Label></div>
                    <Button variant="outline" onClick={() => fetchConnections()} disabled={isRefreshing}><RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />Refresh</Button>
                </div>
            </div>
            <div className="grid gap-4 md:grid-cols-4">
                <Card className="border-green-500/20"><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Online Now</CardTitle><div className="relative"><Zap className="h-4 w-4 text-green-500" /><div className="absolute inset-0 animate-ping opacity-50"><Zap className="h-4 w-4 text-green-500" /></div></div></CardHeader><CardContent><div className="text-3xl font-bold text-green-600">{connections.length}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Routers</CardTitle><Router className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{routers.length}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Download</CardTitle><Download className="h-4 w-4 text-green-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-600">{formatBytes(totalIn)}</div></CardContent></Card>
                <Card><CardHeader className="flex flex-row items-center justify-between pb-2"><CardTitle className="text-sm">Upload</CardTitle><Upload className="h-4 w-4 text-blue-500" /></CardHeader><CardContent><div className="text-2xl font-bold text-blue-600">{formatBytes(totalOut)}</div></CardContent></Card>
            </div>
            <div className="flex items-center justify-between">
                <div className="flex gap-4">
                    <div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input placeholder="Search..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 w-[300px]" /></div>
                    <Select value={selectedRouter} onValueChange={setSelectedRouter}><SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All Routers</SelectItem>{routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="flex items-center gap-4">
                    <span className="text-xs text-muted-foreground">Updated: {lastRefresh.toLocaleTimeString()}</span>
                    {filtered.length > 0 && <Button variant="destructive" size="sm" onClick={() => setShowDisconnectAllConfirm(true)}><LogOut className="mr-2 h-4 w-4" />Disconnect All</Button>}
                </div>
            </div>
            <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><div className="relative"><div className="h-2.5 w-2.5 rounded-full bg-green-500" /><div className="absolute inset-0 h-2.5 w-2.5 rounded-full bg-green-500 animate-ping opacity-75" /></div>Live Connections</CardTitle><CardDescription>{filtered.length} active</CardDescription></CardHeader>
                <CardContent>
                    {isLoading ? <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div> : filtered.length === 0 ? <div className="text-center py-12"><Network className="mx-auto h-12 w-12 text-muted-foreground mb-4" /><h3>No active connections</h3></div> : (
                        <Table><TableHeader><TableRow><TableHead>User</TableHead><TableHead>Profile</TableHead><TableHead>Caller ID</TableHead><TableHead>Uptime</TableHead><TableHead>Download</TableHead><TableHead>Upload</TableHead><TableHead>Router</TableHead><TableHead className="w-[50px]"></TableHead></TableRow></TableHeader>
                            <TableBody>{filtered.map(c => (
                                <TableRow key={`${c.routerId}-${c.id}`} className="group">
                                    <TableCell><div className="flex items-center gap-2"><div className="relative"><div className="h-2 w-2 rounded-full bg-green-500" /><div className="absolute inset-0 h-2 w-2 rounded-full bg-green-500 animate-ping opacity-75" /></div><span className="font-medium">{c.name}</span></div></TableCell>
                                    <TableCell><Badge variant="outline">{c.profile}</Badge></TableCell>
                                    <TableCell className="font-mono text-sm text-muted-foreground">{c.callerID || '-'}</TableCell>
                                    <TableCell><div className="flex items-center gap-1 text-sm"><Clock className="h-3 w-3" />{formatUptime(c.uptime)}</div></TableCell>
                                    <TableCell className="font-medium text-green-600">↓ {formatBytes(c.bytesIn)}</TableCell>
                                    <TableCell className="font-medium text-blue-600">↑ {formatBytes(c.bytesOut)}</TableCell>
                                    <TableCell><Badge variant="secondary">{c.routerName}</Badge></TableCell>
                                    <TableCell><Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive" onClick={() => setDisconnectConnection(c)} disabled={disconnectingIds.has(c.id)}>{disconnectingIds.has(c.id) ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}</Button></TableCell>
                                </TableRow>
                            ))}</TableBody></Table>
                    )}
                </CardContent>
            </Card>

            <ConfirmDialog
                open={!!disconnectConnection}
                onOpenChange={(open) => !open && setDisconnectConnection(null)}
                title="Disconnect Connection"
                description={`Are you sure you want to disconnect "${disconnectConnection?.name}"?`}
                confirmText="Disconnect"
                variant="destructive"
                onConfirm={() => { if (disconnectConnection) handleDisconnect(disconnectConnection) }}
            />

            <ConfirmDialog
                open={showDisconnectAllConfirm}
                onOpenChange={setShowDisconnectAllConfirm}
                title="Disconnect All Connections"
                description={`Are you sure you want to disconnect ALL ${filtered.length} connections?`}
                confirmText="Disconnect All"
                variant="destructive"
                onConfirm={handleDisconnectAll}
            />
        </div>
    )
}
