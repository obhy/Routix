'use client'

import { useState, useEffect } from 'react'
import {
    Settings,
    Router,
    Plus,
    Trash,
    RefreshCw,
    CheckCircle,
    XCircle,
    Wifi,
    Network,
    Eye,
    EyeOff,
    Save,
    Loader2,
    AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { toast } from 'sonner'

interface RouterConfig {
    id?: string
    name: string
    ipAddress: string
    apiPort: number
    useSSL: boolean
    username: string
    password: string
    hotspotEnabled: boolean
    pppoeEnabled: boolean
    isOnline?: boolean
    routerVersion?: string
    cpuUsage?: number
    memoryUsage?: number
    uptime?: string
}

export default function SettingsPage() {
    const [routers, setRouters] = useState<RouterConfig[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [testingId, setTestingId] = useState<string | null>(null)
    const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({})

    const [newRouter, setNewRouter] = useState<RouterConfig>({
        name: '',
        ipAddress: '',
        apiPort: 8728,
        useSSL: false,
        username: 'admin',
        password: '',
        hotspotEnabled: true,
        pppoeEnabled: false,
    })

    // Fetch existing routers
    useEffect(() => {
        fetchRouters()
    }, [])

    const fetchRouters = async () => {
        try {
            const response = await fetch('/api/routers')
            if (response.ok) {
                const data = await response.json()
                setRouters(data)
            }
        } catch (error) {
            console.error('Error fetching routers:', error)
        } finally {
            setIsLoading(false)
        }
    }

    const handleTestConnection = async (router: RouterConfig, isNew: boolean = false) => {
        const testId = isNew ? 'new' : router.id!
        setTestingId(testId)

        try {
            const response = await fetch('/api/routers/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    host: router.ipAddress,
                    port: router.apiPort,
                    username: router.username,
                    password: router.password,
                    useTLS: router.useSSL,
                }),
            })

            const result = await response.json()

            if (result.success) {
                toast.success(`✅ Connected to ${result.identity || router.name}`, {
                    description: `RouterOS ${result.version}`,
                })

                if (!isNew && router.id) {
                    // Update router status in list
                    setRouters(prev => prev.map(r =>
                        r.id === router.id
                            ? { ...r, isOnline: true, routerVersion: result.version }
                            : r
                    ))
                }
            } else {
                toast.error(`❌ Connection failed`, {
                    description: result.error,
                })
            }
        } catch (error) {
            toast.error('Connection test failed')
        } finally {
            setTestingId(null)
        }
    }

    const handleAddRouter = async () => {
        if (!newRouter.name || !newRouter.ipAddress || !newRouter.password) {
            toast.error('Please fill in all required fields')
            return
        }

        setIsSaving(true)

        try {
            const response = await fetch('/api/routers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newRouter),
            })

            const result = await response.json()

            if (response.ok) {
                toast.success(`Router "${newRouter.name}" added successfully!`)
                setRouters([...routers, result])
                setNewRouter({
                    name: '',
                    ipAddress: '',
                    apiPort: 8728,
                    useSSL: false,
                    username: 'admin',
                    password: '',
                    hotspotEnabled: true,
                    pppoeEnabled: false,
                })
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

    const togglePasswordVisibility = (id: string) => {
        setShowPasswords(prev => ({ ...prev, [id]: !prev[id] }))
    }

    return (
        <div className="space-y-6">
            {/* Page Header */}
            <div>
                <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
                    <Settings className="h-8 w-8" />
                    Settings
                </h1>
                <p className="text-muted-foreground">
                    Configure your MikroTik routers and application settings
                </p>
            </div>

            <Tabs defaultValue="routers" className="space-y-6">
                <TabsList>
                    <TabsTrigger value="routers" className="gap-2">
                        <Router className="h-4 w-4" />
                        MikroTik Routers
                    </TabsTrigger>
                    <TabsTrigger value="general" className="gap-2">
                        <Settings className="h-4 w-4" />
                        General
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="routers" className="space-y-6">
                    {/* Add New Router Card */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Plus className="h-5 w-5" />
                                Add New Router
                            </CardTitle>
                            <CardDescription>
                                Connect a new MikroTik router to ROUTIX
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="new-name">Router Name *</Label>
                                    <Input
                                        id="new-name"
                                        placeholder="My MikroTik Router"
                                        value={newRouter.name}
                                        onChange={(e) => setNewRouter({ ...newRouter, name: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="new-ip">IP Address *</Label>
                                    <Input
                                        id="new-ip"
                                        placeholder="192.168.88.1"
                                        value={newRouter.ipAddress}
                                        onChange={(e) => setNewRouter({ ...newRouter, ipAddress: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-4 md:grid-cols-3">
                                <div className="space-y-2">
                                    <Label htmlFor="new-port">API Port</Label>
                                    <Input
                                        id="new-port"
                                        type="number"
                                        value={newRouter.apiPort}
                                        onChange={(e) => setNewRouter({ ...newRouter, apiPort: parseInt(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="new-username">Username</Label>
                                    <Input
                                        id="new-username"
                                        value={newRouter.username}
                                        onChange={(e) => setNewRouter({ ...newRouter, username: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="new-password">Password *</Label>
                                    <div className="relative">
                                        <Input
                                            id="new-password"
                                            type={showPasswords['new'] ? 'text' : 'password'}
                                            value={newRouter.password}
                                            onChange={(e) => setNewRouter({ ...newRouter, password: e.target.value })}
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="absolute right-0 top-0 h-full px-3"
                                            onClick={() => togglePasswordVisibility('new')}
                                        >
                                            {showPasswords['new'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-6">
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="new-ssl"
                                        checked={newRouter.useSSL}
                                        onCheckedChange={(checked) => setNewRouter({ ...newRouter, useSSL: !!checked })}
                                    />
                                    <Label htmlFor="new-ssl" className="text-sm">Use SSL (port 8729)</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="new-hotspot"
                                        checked={newRouter.hotspotEnabled}
                                        onCheckedChange={(checked) => setNewRouter({ ...newRouter, hotspotEnabled: !!checked })}
                                    />
                                    <Label htmlFor="new-hotspot" className="text-sm flex items-center gap-1">
                                        <Wifi className="h-3 w-3" />
                                        Hotspot
                                    </Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <Checkbox
                                        id="new-pppoe"
                                        checked={newRouter.pppoeEnabled}
                                        onCheckedChange={(checked) => setNewRouter({ ...newRouter, pppoeEnabled: !!checked })}
                                    />
                                    <Label htmlFor="new-pppoe" className="text-sm flex items-center gap-1">
                                        <Network className="h-3 w-3" />
                                        PPPoE
                                    </Label>
                                </div>
                            </div>

                            <Separator />

                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    onClick={() => handleTestConnection(newRouter, true)}
                                    disabled={testingId === 'new' || !newRouter.ipAddress || !newRouter.password}
                                >
                                    {testingId === 'new' ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Testing...
                                        </>
                                    ) : (
                                        <>
                                            <RefreshCw className="mr-2 h-4 w-4" />
                                            Test Connection
                                        </>
                                    )}
                                </Button>
                                <Button onClick={handleAddRouter} disabled={isSaving}>
                                    {isSaving ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Save className="mr-2 h-4 w-4" />
                                            Add Router
                                        </>
                                    )}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Existing Routers */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Connected Routers</CardTitle>
                            <CardDescription>
                                Manage your existing MikroTik router connections
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="flex items-center justify-center py-8">
                                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                                </div>
                            ) : routers.length === 0 ? (
                                <div className="text-center py-8">
                                    <Router className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                                    <p className="text-muted-foreground">No routers configured yet</p>
                                    <p className="text-sm text-muted-foreground">Add your first router above</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {routers.map((router) => (
                                        <div
                                            key={router.id}
                                            className="flex items-center justify-between p-4 rounded-lg border bg-card"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`h-3 w-3 rounded-full ${router.isOnline ? 'bg-green-500' : 'bg-red-500'
                                                    }`} />
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="font-medium">{router.name}</h4>
                                                        {router.routerVersion && (
                                                            <Badge variant="outline" className="text-xs">
                                                                {router.routerVersion}
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-sm text-muted-foreground font-mono">
                                                        {router.ipAddress}:{router.apiPort}
                                                        {router.useSSL && ' (SSL)'}
                                                    </p>
                                                    <div className="flex gap-2 mt-1">
                                                        {router.hotspotEnabled && (
                                                            <Badge variant="secondary" className="text-xs gap-1">
                                                                <Wifi className="h-3 w-3" />
                                                                Hotspot
                                                            </Badge>
                                                        )}
                                                        {router.pppoeEnabled && (
                                                            <Badge variant="secondary" className="text-xs gap-1">
                                                                <Network className="h-3 w-3" />
                                                                PPPoE
                                                            </Badge>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleTestConnection(router)}
                                                    disabled={testingId === router.id}
                                                >
                                                    {testingId === router.id ? (
                                                        <Loader2 className="h-4 w-4 animate-spin" />
                                                    ) : (
                                                        <RefreshCw className="h-4 w-4" />
                                                    )}
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="text-destructive hover:text-destructive"
                                                    onClick={() => setDeleteRouterId(router.id!)}
                                                >
                                                    <Trash className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Connection Tips */}
                    <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
                                <AlertTriangle className="h-5 w-5" />
                                MikroTik API Setup Tips
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="text-sm text-amber-700 dark:text-amber-300 space-y-2">
                            <p><strong>1. Enable API Service:</strong></p>
                            <pre className="bg-amber-100 dark:bg-amber-900 p-2 rounded text-xs font-mono">
                                /ip service enable api
                            </pre>
                            <p><strong>2. (Optional) Enable API-SSL for secure connections:</strong></p>
                            <pre className="bg-amber-100 dark:bg-amber-900 p-2 rounded text-xs font-mono">
                                /ip service enable api-ssl
                            </pre>
                            <p><strong>3. Make sure the API port is accessible from this server</strong></p>
                            <p><strong>4. Default ports:</strong> API = 8728, API-SSL = 8729</p>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="general" className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Application Settings</CardTitle>
                            <CardDescription>
                                General application configuration
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Application Name</Label>
                                    <Input defaultValue="ROUTIX" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Currency</Label>
                                    <Input defaultValue="IDR" />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Timezone</Label>
                                <Input defaultValue="Asia/Jakarta" />
                            </div>
                            <Separator />
                            <Button>
                                <Save className="mr-2 h-4 w-4" />
                                Save Settings
                            </Button>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Delete Confirmation Dialog */}
            <ConfirmDialog
                open={!!deleteRouterId}
                onOpenChange={(open) => !open && setDeleteRouterId(null)}
                title="Delete Router"
                description="Are you sure you want to delete this router? This action cannot be undone."
                confirmText="Delete"
                variant="destructive"
                onConfirm={() => { if (deleteRouterId) handleDeleteRouter(deleteRouterId) }}
            />
        </div>
    )
}
