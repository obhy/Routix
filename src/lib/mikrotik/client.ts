import RouterOSAPI from 'node-routeros'

export interface MikroTikConfig {
    host: string
    port: number
    username: string
    password: string
    useTLS?: boolean
    timeout?: number
}

export interface MikroTikResponse {
    success: boolean
    data?: Record<string, string>[]
    error?: string
}

export class MikroTikClient {
    private config: MikroTikConfig
    private api: RouterOSAPI.RouterOSAPI | null = null
    private connected: boolean = false

    constructor(config: MikroTikConfig) {
        this.config = {
            ...config,
            timeout: config.timeout || 10000,
        }
    }

    async connect(): Promise<boolean> {
        try {
            this.api = new RouterOSAPI.RouterOSAPI({
                host: this.config.host,
                port: this.config.port,
                user: this.config.username,
                password: this.config.password,
                tls: this.config.useTLS ? {} : undefined,
                timeout: this.config.timeout,
            })

            await this.api.connect()
            this.connected = true
            return true
        } catch (error) {
            this.connected = false
            throw error
        }
    }

    async disconnect(): Promise<void> {
        if (this.api && this.connected) {
            try {
                await this.api.close()
            } catch {
                // Ignore disconnect errors
            }
            this.connected = false
        }
    }

    isConnected(): boolean {
        return this.connected
    }

    async execute(command: string, params?: Record<string, string>): Promise<MikroTikResponse> {
        if (!this.api || !this.connected) {
            await this.connect()
        }

        try {
            const result = await this.api!.write(command, params ? this.formatParams(params) : undefined)
            return { success: true, data: result as Record<string, string>[] }
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            }
        }
    }

    private formatParams(params: Record<string, string>): string[] {
        return Object.entries(params).map(([key, value]) => `=${key}=${value}`)
    }

    // ============================================
    // SYSTEM OPERATIONS
    // ============================================

    async getSystemResource(): Promise<MikroTikResponse> {
        return this.execute('/system/resource/print')
    }

    async getSystemIdentity(): Promise<MikroTikResponse> {
        return this.execute('/system/identity/print')
    }

    async getSystemRouterboard(): Promise<MikroTikResponse> {
        return this.execute('/system/routerboard/print')
    }

    // ============================================
    // HOTSPOT OPERATIONS
    // ============================================

    async getHotspotUsers(): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/print')
    }

    async getHotspotUser(id: string): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/print', { '.id': id })
    }

    async addHotspotUser(params: {
        name: string
        password: string
        profile?: string
        comment?: string
        disabled?: boolean
    }): Promise<MikroTikResponse> {
        const mikrotikParams: Record<string, string> = {
            name: params.name,
            password: params.password,
        }
        if (params.profile) mikrotikParams.profile = params.profile
        if (params.comment) mikrotikParams.comment = params.comment
        if (params.disabled) mikrotikParams.disabled = 'yes'

        return this.execute('/ip/hotspot/user/add', mikrotikParams)
    }

    async updateHotspotUser(id: string, params: Record<string, string>): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/set', { '.id': id, ...params })
    }

    async removeHotspotUser(id: string): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/remove', { '.id': id })
    }

    async getHotspotActive(): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/active/print')
    }

    async kickHotspotUser(id: string): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/active/remove', { '.id': id })
    }

    async getHotspotProfiles(): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/profile/print')
    }

    async addHotspotProfile(params: {
        name: string
        rateLimit?: string
        sharedUsers?: number
        sessionTimeout?: string
        idleTimeout?: string
        addressPool?: string
        parentQueue?: string
    }): Promise<MikroTikResponse> {
        const mikrotikParams: Record<string, string> = {
            name: params.name,
        }
        if (params.rateLimit) mikrotikParams['rate-limit'] = params.rateLimit
        if (params.sharedUsers) mikrotikParams['shared-users'] = String(params.sharedUsers)
        if (params.sessionTimeout) mikrotikParams['session-timeout'] = params.sessionTimeout
        if (params.idleTimeout) mikrotikParams['idle-timeout'] = params.idleTimeout
        if (params.addressPool) mikrotikParams['address-pool'] = params.addressPool
        if (params.parentQueue) mikrotikParams['parent-queue'] = params.parentQueue

        return this.execute('/ip/hotspot/user/profile/add', mikrotikParams)
    }

    async updateHotspotProfile(id: string, params: Record<string, string>): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/profile/set', { '.id': id, ...params })
    }

    async removeHotspotProfile(id: string): Promise<MikroTikResponse> {
        return this.execute('/ip/hotspot/user/profile/remove', { '.id': id })
    }

    // ============================================
    // PPPOE OPERATIONS
    // ============================================

    async getPPPoESecrets(): Promise<MikroTikResponse> {
        return this.execute('/ppp/secret/print')
    }

    async getPPPoESecret(id: string): Promise<MikroTikResponse> {
        return this.execute('/ppp/secret/print', { '.id': id })
    }

    async addPPPoESecret(params: {
        name: string
        password: string
        profile?: string
        service?: string
        comment?: string
        disabled?: boolean
    }): Promise<MikroTikResponse> {
        const mikrotikParams: Record<string, string> = {
            name: params.name,
            password: params.password,
            service: params.service || 'pppoe',
        }
        if (params.profile) mikrotikParams.profile = params.profile
        if (params.comment) mikrotikParams.comment = params.comment
        if (params.disabled) mikrotikParams.disabled = 'yes'

        return this.execute('/ppp/secret/add', mikrotikParams)
    }

    async updatePPPoESecret(id: string, params: Record<string, string>): Promise<MikroTikResponse> {
        return this.execute('/ppp/secret/set', { '.id': id, ...params })
    }

    async removePPPoESecret(id: string): Promise<MikroTikResponse> {
        return this.execute('/ppp/secret/remove', { '.id': id })
    }

    async getPPPoEActive(): Promise<MikroTikResponse> {
        return this.execute('/ppp/active/print')
    }

    async kickPPPoEUser(id: string): Promise<MikroTikResponse> {
        return this.execute('/ppp/active/remove', { '.id': id })
    }

    async getPPPoEProfiles(): Promise<MikroTikResponse> {
        return this.execute('/ppp/profile/print')
    }

    async addPPPoEProfile(params: {
        name: string
        localAddress?: string
        remoteAddress?: string
        rateLimit?: string
        parentQueue?: string
    }): Promise<MikroTikResponse> {
        const mikrotikParams: Record<string, string> = {
            name: params.name,
        }
        if (params.localAddress) mikrotikParams['local-address'] = params.localAddress
        if (params.remoteAddress) mikrotikParams['remote-address'] = params.remoteAddress
        if (params.rateLimit) mikrotikParams['rate-limit'] = params.rateLimit
        if (params.parentQueue) mikrotikParams['parent-queue'] = params.parentQueue

        return this.execute('/ppp/profile/add', mikrotikParams)
    }

    async updatePPPoEProfile(id: string, params: Record<string, string>): Promise<MikroTikResponse> {
        return this.execute('/ppp/profile/set', { '.id': id, ...params })
    }

    async removePPPoEProfile(id: string): Promise<MikroTikResponse> {
        return this.execute('/ppp/profile/remove', { '.id': id })
    }

    // ============================================
    // INTERFACE TRAFFIC
    // ============================================

    async getInterfaceTraffic(interfaceName: string): Promise<MikroTikResponse> {
        return this.execute('/interface/monitor-traffic', {
            interface: interfaceName,
            once: '',
        })
    }

    async getInterfaces(): Promise<MikroTikResponse> {
        return this.execute('/interface/print')
    }
}

// Factory function to create a client
export function createMikroTikClient(config: MikroTikConfig): MikroTikClient {
    return new MikroTikClient(config)
}
