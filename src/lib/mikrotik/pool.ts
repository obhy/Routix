import { MikroTikClient, createMikroTikClient, MikroTikConfig } from './client'
import { db } from '@/lib/db'

interface PooledConnection {
    client: MikroTikClient
    routerId: string
    lastUsed: Date
    isHealthy: boolean
}

class MikroTikPool {
    private connections: Map<string, PooledConnection> = new Map()
    private healthCheckInterval: NodeJS.Timeout | null = null
    private readonly maxIdleTime = 5 * 60 * 1000 // 5 minutes

    constructor() {
        // Start health check if in server environment
        if (typeof window === 'undefined') {
            this.startHealthCheck()
        }
    }

    async getConnection(routerId: string): Promise<MikroTikClient> {
        // Check if we have an existing connection
        const existing = this.connections.get(routerId)
        if (existing && existing.isHealthy && existing.client.isConnected()) {
            existing.lastUsed = new Date()
            return existing.client
        }

        // Get router config from database
        const router = await db.router.findUnique({
            where: { id: routerId },
        })

        if (!router) {
            throw new Error(`Router not found: ${routerId}`)
        }

        // Create new connection
        const config: MikroTikConfig = {
            host: router.ipAddress,
            port: router.apiPort,
            username: router.username,
            password: router.password,
            useTLS: router.useSSL,
        }

        const client = createMikroTikClient(config)
        await client.connect()

        // Store in pool
        this.connections.set(routerId, {
            client,
            routerId,
            lastUsed: new Date(),
            isHealthy: true,
        })

        // Update router online status
        await db.router.update({
            where: { id: routerId },
            data: {
                isOnline: true,
                lastCheck: new Date(),
            },
        })

        return client
    }

    async testConnection(config: MikroTikConfig): Promise<{
        success: boolean
        identity?: string
        version?: string
        error?: string
    }> {
        const client = createMikroTikClient(config)
        try {
            console.log('[MikroTik] Testing connection to:', config.host)
            await client.connect()
            console.log('[MikroTik] Connected successfully')

            const identityResult = await client.getSystemIdentity()
            console.log('[MikroTik] Identity result:', JSON.stringify(identityResult))

            const resourceResult = await client.getSystemResource()
            console.log('[MikroTik] Resource result:', JSON.stringify(resourceResult).slice(0, 500))

            await client.disconnect()

            // Handle different response structures
            let identity = ''
            let version = ''

            if (identityResult.success && identityResult.data) {
                const data = identityResult.data
                if (Array.isArray(data) && data.length > 0) {
                    identity = data[0]?.name || data[0]?.['name'] || ''
                }
            }

            if (resourceResult.success && resourceResult.data) {
                const data = resourceResult.data
                if (Array.isArray(data) && data.length > 0) {
                    version = data[0]?.version || data[0]?.['version'] || ''
                }
            }

            console.log('[MikroTik] Parsed - Identity:', identity, 'Version:', version)

            // If we got here without errors, connection was successful
            return {
                success: true,
                identity: identity || 'MikroTik',
                version: version || 'Unknown',
            }
        } catch (error) {
            console.error('[MikroTik] Connection error:', error)
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Connection failed',
            }
        }
    }

    async removeConnection(routerId: string): Promise<void> {
        const connection = this.connections.get(routerId)
        if (connection) {
            await connection.client.disconnect()
            this.connections.delete(routerId)
        }
    }

    async getRouterStats(routerId: string): Promise<{
        cpuUsage?: number
        memoryUsage?: number
        uptime?: string
        version?: string
    } | null> {
        try {
            const client = await this.getConnection(routerId)
            const result = await client.getSystemResource()

            if (result.success && result.data?.[0]) {
                const resource = result.data[0]
                const freeMemory = parseInt(resource['free-memory'] || '0')
                const totalMemory = parseInt(resource['total-memory'] || '1')
                const memoryUsage = Math.round(((totalMemory - freeMemory) / totalMemory) * 100)

                return {
                    cpuUsage: parseInt(resource['cpu-load'] || '0'),
                    memoryUsage,
                    uptime: resource.uptime,
                    version: resource.version,
                }
            }

            return null
        } catch {
            return null
        }
    }

    async getAllRoutersStats(): Promise<Map<string, {
        isOnline: boolean
        cpuUsage?: number
        memoryUsage?: number
        uptime?: string
    }>> {
        const routers = await db.router.findMany()
        const stats = new Map()

        await Promise.all(
            routers.map(async (router) => {
                try {
                    const routerStats = await this.getRouterStats(router.id)
                    stats.set(router.id, {
                        isOnline: !!routerStats,
                        ...routerStats,
                    })

                    // Update database
                    await db.router.update({
                        where: { id: router.id },
                        data: {
                            isOnline: !!routerStats,
                            lastCheck: new Date(),
                            cpuUsage: routerStats?.cpuUsage,
                            memoryUsage: routerStats?.memoryUsage,
                            uptime: routerStats?.uptime,
                            routerVersion: routerStats?.version,
                        },
                    })
                } catch {
                    stats.set(router.id, { isOnline: false })
                    await db.router.update({
                        where: { id: router.id },
                        data: {
                            isOnline: false,
                            lastCheck: new Date(),
                        },
                    })
                }
            })
        )

        return stats
    }

    private startHealthCheck(): void {
        // Run health check every minute
        this.healthCheckInterval = setInterval(async () => {
            await this.performHealthCheck()
        }, 60 * 1000)
    }

    private async performHealthCheck(): Promise<void> {
        const now = new Date()

        for (const [routerId, connection] of this.connections) {
            // Remove idle connections
            const idleTime = now.getTime() - connection.lastUsed.getTime()
            if (idleTime > this.maxIdleTime) {
                await this.removeConnection(routerId)
                continue
            }

            // Check connection health
            try {
                if (!connection.client.isConnected()) {
                    connection.isHealthy = false
                    continue
                }

                const result = await connection.client.getSystemResource()
                connection.isHealthy = result.success
            } catch {
                connection.isHealthy = false
            }
        }
    }

    destroy(): void {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval)
        }

        for (const [routerId] of this.connections) {
            this.removeConnection(routerId)
        }
    }
}

// Singleton instance
const globalForPool = globalThis as unknown as {
    mikrotikPool: MikroTikPool | undefined
}

export const mikrotikPool = globalForPool.mikrotikPool ?? new MikroTikPool()

if (process.env.NODE_ENV !== 'production') {
    globalForPool.mikrotikPool = mikrotikPool
}

export { MikroTikPool }
