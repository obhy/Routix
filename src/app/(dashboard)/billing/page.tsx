'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    CreditCard, Settings, Receipt, DollarSign, Clock, CheckCircle, XCircle,
    AlertCircle, Copy, Check, Eye, EyeOff, Loader2, RefreshCw, TrendingUp,
    Wallet, QrCode, ExternalLink, ToggleLeft, ToggleRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { toast } from 'sonner'

interface Payment {
    id: string
    customerId: string
    customer: { name: string | null; username: string; phone: string | null }
    amount: number
    method: string
    gateway: string | null
    status: string
    externalId: string | null
    transactionId: string | null
    feeAmount: number
    createdAt: string
    paidAt: string | null
}

interface TransactionData {
    payments: Payment[]
    pagination: { page: number; limit: number; total: number; totalPages: number }
    stats: {
        byStatus: Array<{ status: string; _sum: { amount: number | null }; _count: { _all: number } }>
        today: { count: number; amount: number }
    }
}

interface BillingSettings {
    tripay_enabled: string
    tripay_api_key: string
    tripay_private_key: string
    tripay_merchant_code: string
    xendit_enabled: string
    xendit_api_key: string
    xendit_callback_token: string
    midtrans_enabled: string
    midtrans_server_key: string
    midtrans_client_key: string
    midtrans_is_production: string
    billing_processing_fee: string
}

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)
}

const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    })
}

export default function BillingPage() {
    const [activeTab, setActiveTab] = useState('transactions')
    const [transactions, setTransactions] = useState<TransactionData | null>(null)
    const [settings, setSettings] = useState<BillingSettings>({
        tripay_enabled: 'false',
        tripay_api_key: '',
        tripay_private_key: '',
        tripay_merchant_code: '',
        xendit_enabled: 'false',
        xendit_api_key: '',
        xendit_callback_token: '',
        midtrans_enabled: 'false',
        midtrans_server_key: '',
        midtrans_client_key: '',
        midtrans_is_production: 'false',
        billing_processing_fee: 'false',
    })
    const [isLoading, setIsLoading] = useState(true)
    const [isSaving, setIsSaving] = useState(false)
    const [filterGateway, setFilterGateway] = useState('all')
    const [filterStatus, setFilterStatus] = useState('all')
    const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({})
    const [copiedField, setCopiedField] = useState<string | null>(null)

    const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''

    const fetchTransactions = useCallback(async () => {
        try {
            const params = new URLSearchParams()
            if (filterGateway !== 'all') params.set('gateway', filterGateway)
            if (filterStatus !== 'all') params.set('status', filterStatus)

            const res = await fetch(`/api/billing/transactions?${params}`)
            if (res.ok) {
                setTransactions(await res.json())
            }
        } catch (error) {
            console.error('Error fetching transactions:', error)
        }
    }, [filterGateway, filterStatus])

    const fetchSettings = useCallback(async () => {
        try {
            const res = await fetch('/api/billing')
            if (res.ok) {
                const data = await res.json()
                setSettings(prev => ({ ...prev, ...data }))
            }
        } catch (error) {
            console.error('Error fetching settings:', error)
        } finally {
            setIsLoading(false)
        }
    }, [])

    useEffect(() => {
        fetchSettings()
        fetchTransactions()
    }, [fetchSettings, fetchTransactions])

    const handleSaveSettings = async () => {
        setIsSaving(true)
        try {
            const res = await fetch('/api/billing', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings),
            })
            if (res.ok) {
                toast.success('Settings saved successfully')
                fetchSettings()
            } else {
                toast.error('Failed to save settings')
            }
        } catch (error) {
            toast.error('Error saving settings')
        } finally {
            setIsSaving(false)
        }
    }

    const copyToClipboard = (text: string, field: string) => {
        navigator.clipboard.writeText(text)
        setCopiedField(field)
        setTimeout(() => setCopiedField(null), 2000)
    }

    const toggleSecret = (field: string) => {
        setShowSecrets(prev => ({ ...prev, [field]: !prev[field] }))
    }

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'SUCCESS':
                return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle className="w-3 h-3 mr-1" /> Paid</Badge>
            case 'PENDING':
                return <Badge variant="outline" className="text-amber-500 border-amber-500/30"><Clock className="w-3 h-3 mr-1" /> Pending</Badge>
            case 'EXPIRED':
                return <Badge variant="outline" className="text-gray-500"><XCircle className="w-3 h-3 mr-1" /> Expired</Badge>
            case 'FAILED':
                return <Badge variant="destructive"><AlertCircle className="w-3 h-3 mr-1" /> Failed</Badge>
            default:
                return <Badge variant="outline">{status}</Badge>
        }
    }

    const getGatewayBadge = (gateway: string | null) => {
        if (!gateway) return <Badge variant="outline">Manual</Badge>
        const colors: Record<string, string> = {
            TRIPAY: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
            XENDIT: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
            MIDTRANS: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
        }
        return <Badge className={colors[gateway] || ''}>{gateway}</Badge>
    }

    // Calculate stats
    const totalRevenue = transactions?.stats.byStatus
        .filter(s => s.status === 'SUCCESS')
        .reduce((sum, s) => sum + (s._sum.amount || 0), 0) || 0
    const pendingAmount = transactions?.stats.byStatus
        .filter(s => s.status === 'PENDING')
        .reduce((sum, s) => sum + (s._sum.amount || 0), 0) || 0

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-green-500/20 to-emerald-500/10">
                            <Wallet className="h-6 w-6 text-green-500" />
                        </div>
                        Billing & Payments
                    </h1>
                    <p className="text-muted-foreground">
                        Manage payment gateways and view transactions
                    </p>
                </div>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full max-w-md grid-cols-2">
                    <TabsTrigger value="transactions" className="gap-2">
                        <Receipt className="h-4 w-4" /> Transactions
                    </TabsTrigger>
                    <TabsTrigger value="settings" className="gap-2">
                        <Settings className="h-4 w-4" /> Settings
                    </TabsTrigger>
                </TabsList>

                {/* Transactions Tab */}
                <TabsContent value="transactions" className="space-y-6">
                    {/* Stats Cards */}
                    <div className="grid gap-4 md:grid-cols-4">
                        <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                                <DollarSign className="h-4 w-4 text-green-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-green-600">{formatCurrency(totalRevenue)}</div>
                                <p className="text-xs text-muted-foreground mt-1">All time</p>
                            </CardContent>
                        </Card>

                        <Card className="bg-gradient-to-br from-amber-500/10 to-amber-600/5 border-amber-500/20">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                                <Clock className="h-4 w-4 text-amber-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-amber-600">{formatCurrency(pendingAmount)}</div>
                                <p className="text-xs text-muted-foreground mt-1">Awaiting payment</p>
                            </CardContent>
                        </Card>

                        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Today</CardTitle>
                                <TrendingUp className="h-4 w-4 text-blue-500" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-blue-600">{formatCurrency(transactions?.stats.today.amount || 0)}</div>
                                <p className="text-xs text-muted-foreground mt-1">{transactions?.stats.today.count || 0} transactions</p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Transactions</CardTitle>
                                <Receipt className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{transactions?.pagination.total || 0}</div>
                                <p className="text-xs text-muted-foreground mt-1">All records</p>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Filters & Table */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle>Transaction History</CardTitle>
                                <div className="flex items-center gap-3">
                                    <Select value={filterGateway} onValueChange={setFilterGateway}>
                                        <SelectTrigger className="w-[150px]">
                                            <SelectValue placeholder="Gateway" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Gateways</SelectItem>
                                            <SelectItem value="TRIPAY">Tripay</SelectItem>
                                            <SelectItem value="XENDIT">Xendit</SelectItem>
                                            <SelectItem value="MIDTRANS">Midtrans</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Select value={filterStatus} onValueChange={setFilterStatus}>
                                        <SelectTrigger className="w-[130px]">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Status</SelectItem>
                                            <SelectItem value="SUCCESS">Paid</SelectItem>
                                            <SelectItem value="PENDING">Pending</SelectItem>
                                            <SelectItem value="EXPIRED">Expired</SelectItem>
                                            <SelectItem value="FAILED">Failed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button variant="outline" size="icon" onClick={fetchTransactions}>
                                        <RefreshCw className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Amount</TableHead>
                                        <TableHead>Gateway</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Transaction ID</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {transactions?.payments.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                                <Receipt className="mx-auto h-8 w-8 mb-2 opacity-50" />
                                                No transactions found
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        transactions?.payments.map(payment => (
                                            <TableRow key={payment.id}>
                                                <TableCell className="text-sm">{formatDate(payment.createdAt)}</TableCell>
                                                <TableCell>
                                                    <div>
                                                        <p className="font-medium">{payment.customer.name || payment.customer.username}</p>
                                                        {payment.customer.phone && (
                                                            <p className="text-xs text-muted-foreground">{payment.customer.phone}</p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <span className="font-medium">{formatCurrency(payment.amount)}</span>
                                                    {payment.feeAmount > 0 && (
                                                        <p className="text-xs text-muted-foreground">+{formatCurrency(payment.feeAmount)} fee</p>
                                                    )}
                                                </TableCell>
                                                <TableCell>{getGatewayBadge(payment.gateway)}</TableCell>
                                                <TableCell>{getStatusBadge(payment.status)}</TableCell>
                                                <TableCell className="font-mono text-xs text-muted-foreground">
                                                    {payment.transactionId || payment.externalId || '-'}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Settings Tab */}
                <TabsContent value="settings" className="space-y-6">
                    {isLoading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                        </div>
                    ) : (
                        <>
                            {/* Processing Fee */}
                            <Card className="border-dashed">
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="flex items-center gap-2">
                                                <DollarSign className="h-5 w-5" />
                                                Processing Fee
                                            </CardTitle>
                                            <CardDescription>
                                                Add 0.7% processing fee to customer payments
                                            </CardDescription>
                                        </div>
                                        <Switch
                                            checked={settings.billing_processing_fee === 'true'}
                                            onCheckedChange={(checked) =>
                                                setSettings(prev => ({ ...prev, billing_processing_fee: checked ? 'true' : 'false' }))
                                            }
                                        />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-sm text-muted-foreground">
                                        {settings.billing_processing_fee === 'true'
                                            ? '✅ Processing fee enabled. Customers will pay extra 0.7% and you receive 100% of the original amount.'
                                            : '❌ Processing fee disabled. The gateway fee will be deducted from your payment amount.'}
                                    </p>
                                </CardContent>
                            </Card>

                            {/* Payment Gateways */}
                            <div className="grid gap-6 lg:grid-cols-3">
                                {/* Tripay */}
                                <Card className={settings.tripay_enabled === 'true' ? 'border-blue-500/50' : ''}>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-lg bg-blue-500/10">
                                                    <QrCode className="h-5 w-5 text-blue-500" />
                                                </div>
                                                <div>
                                                    <CardTitle className="text-lg">Tripay</CardTitle>
                                                    <CardDescription>Indonesia Payment Gateway</CardDescription>
                                                </div>
                                            </div>
                                            <Switch
                                                checked={settings.tripay_enabled === 'true'}
                                                onCheckedChange={(checked) =>
                                                    setSettings(prev => ({ ...prev, tripay_enabled: checked ? 'true' : 'false' }))
                                                }
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-2">
                                            <Label>Merchant Code</Label>
                                            <Input
                                                value={settings.tripay_merchant_code}
                                                onChange={e => setSettings(prev => ({ ...prev, tripay_merchant_code: e.target.value }))}
                                                placeholder="T12345"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>API Key</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['tripay_api_key'] ? 'text' : 'password'}
                                                    value={settings.tripay_api_key}
                                                    onChange={e => setSettings(prev => ({ ...prev, tripay_api_key: e.target.value }))}
                                                    placeholder="DEV-xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('tripay_api_key')}>
                                                    {showSecrets['tripay_api_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Private Key</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['tripay_private_key'] ? 'text' : 'password'}
                                                    value={settings.tripay_private_key}
                                                    onChange={e => setSettings(prev => ({ ...prev, tripay_private_key: e.target.value }))}
                                                    placeholder="xxx-xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('tripay_private_key')}>
                                                    {showSecrets['tripay_private_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Webhook URL</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    value={`${baseUrl}/api/webhooks/tripay`}
                                                    readOnly
                                                    className="font-mono text-xs"
                                                />
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    onClick={() => copyToClipboard(`${baseUrl}/api/webhooks/tripay`, 'tripay_webhook')}
                                                >
                                                    {copiedField === 'tripay_webhook' ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                            <p className="text-xs text-muted-foreground">Copy this URL to Tripay dashboard</p>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Xendit */}
                                <Card className={settings.xendit_enabled === 'true' ? 'border-purple-500/50' : ''}>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-lg bg-purple-500/10">
                                                    <CreditCard className="h-5 w-5 text-purple-500" />
                                                </div>
                                                <div>
                                                    <CardTitle className="text-lg">Xendit</CardTitle>
                                                    <CardDescription>Southeast Asia Payments</CardDescription>
                                                </div>
                                            </div>
                                            <Switch
                                                checked={settings.xendit_enabled === 'true'}
                                                onCheckedChange={(checked) =>
                                                    setSettings(prev => ({ ...prev, xendit_enabled: checked ? 'true' : 'false' }))
                                                }
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-2">
                                            <Label>Secret API Key</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['xendit_api_key'] ? 'text' : 'password'}
                                                    value={settings.xendit_api_key}
                                                    onChange={e => setSettings(prev => ({ ...prev, xendit_api_key: e.target.value }))}
                                                    placeholder="xnd_development_xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('xendit_api_key')}>
                                                    {showSecrets['xendit_api_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Callback Verification Token</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['xendit_callback_token'] ? 'text' : 'password'}
                                                    value={settings.xendit_callback_token}
                                                    onChange={e => setSettings(prev => ({ ...prev, xendit_callback_token: e.target.value }))}
                                                    placeholder="xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('xendit_callback_token')}>
                                                    {showSecrets['xendit_callback_token'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Webhook URL</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    value={`${baseUrl}/api/webhooks/xendit`}
                                                    readOnly
                                                    className="font-mono text-xs"
                                                />
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    onClick={() => copyToClipboard(`${baseUrl}/api/webhooks/xendit`, 'xendit_webhook')}
                                                >
                                                    {copiedField === 'xendit_webhook' ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                            <p className="text-xs text-muted-foreground">Use for QR Codes webhook in Xendit dashboard</p>
                                        </div>
                                    </CardContent>
                                </Card>

                                {/* Midtrans */}
                                <Card className={settings.midtrans_enabled === 'true' ? 'border-cyan-500/50' : ''}>
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="p-2 rounded-lg bg-cyan-500/10">
                                                    <Wallet className="h-5 w-5 text-cyan-500" />
                                                </div>
                                                <div>
                                                    <CardTitle className="text-lg">Midtrans</CardTitle>
                                                    <CardDescription>Powered by GoPay QRIS</CardDescription>
                                                </div>
                                            </div>
                                            <Switch
                                                checked={settings.midtrans_enabled === 'true'}
                                                onCheckedChange={(checked) =>
                                                    setSettings(prev => ({ ...prev, midtrans_enabled: checked ? 'true' : 'false' }))
                                                }
                                            />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-2">
                                            <Label>Server Key</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['midtrans_server_key'] ? 'text' : 'password'}
                                                    value={settings.midtrans_server_key}
                                                    onChange={e => setSettings(prev => ({ ...prev, midtrans_server_key: e.target.value }))}
                                                    placeholder="SB-Mid-server-xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('midtrans_server_key')}>
                                                    {showSecrets['midtrans_server_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Client Key</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    type={showSecrets['midtrans_client_key'] ? 'text' : 'password'}
                                                    value={settings.midtrans_client_key}
                                                    onChange={e => setSettings(prev => ({ ...prev, midtrans_client_key: e.target.value }))}
                                                    placeholder="SB-Mid-client-xxx..."
                                                />
                                                <Button variant="outline" size="icon" onClick={() => toggleSecret('midtrans_client_key')}>
                                                    {showSecrets['midtrans_client_key'] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-between py-2">
                                            <Label>Production Mode</Label>
                                            <Switch
                                                checked={settings.midtrans_is_production === 'true'}
                                                onCheckedChange={(checked) =>
                                                    setSettings(prev => ({ ...prev, midtrans_is_production: checked ? 'true' : 'false' }))
                                                }
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Webhook URL</Label>
                                            <div className="flex gap-2">
                                                <Input
                                                    value={`${baseUrl}/api/webhooks/midtrans`}
                                                    readOnly
                                                    className="font-mono text-xs"
                                                />
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    onClick={() => copyToClipboard(`${baseUrl}/api/webhooks/midtrans`, 'midtrans_webhook')}
                                                >
                                                    {copiedField === 'midtrans_webhook' ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                            <p className="text-xs text-muted-foreground">Set as Payment Notification URL in Midtrans dashboard</p>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Save Button */}
                            <div className="flex justify-end">
                                <Button onClick={handleSaveSettings} disabled={isSaving} size="lg" className="gap-2">
                                    {isSaving ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        <Check className="h-4 w-4" />
                                    )}
                                    Save Settings
                                </Button>
                            </div>
                        </>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    )
}
