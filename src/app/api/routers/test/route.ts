import { NextRequest, NextResponse } from 'next/server'
import RouterOSAPI from 'node-routeros'

// POST /api/routers/test - Test router connection without saving
export async function POST(request: NextRequest) {
    try {
        const body = await request.json()
        const { host, port = 8728, username, password, useTLS = false } = body

        if (!host || !username || !password) {
            return NextResponse.json(
                { success: false, error: 'Missing required fields (host, username, password)' },
                { status: 400 }
            )
        }

        console.log(`[MikroTik Test] Connecting to ${host}:${port} as ${username} (TLS: ${useTLS})`)

        // Create API instance
        const api = new RouterOSAPI.RouterOSAPI({
            host,
            port,
            user: username,
            password,
            tls: useTLS ? {} : undefined,
            timeout: 10000,
        })

        try {
            // Connect
            await api.connect()
            console.log('[MikroTik Test] Connected!')

            // Get identity
            const identityResult = await api.write('/system/identity/print')
            console.log('[MikroTik Test] Identity:', identityResult)

            // Get resource
            const resourceResult = await api.write('/system/resource/print')
            console.log('[MikroTik Test] Resource:', resourceResult)

            // Close connection
            await api.close()

            // Parse results
            const identity = Array.isArray(identityResult) && identityResult[0]
                ? identityResult[0].name || 'Unknown'
                : 'MikroTik'

            const version = Array.isArray(resourceResult) && resourceResult[0]
                ? resourceResult[0].version || 'Unknown'
                : 'Unknown'

            return NextResponse.json({
                success: true,
                identity,
                version,
            })

        } catch (apiError) {
            console.error('[MikroTik Test] API Error:', apiError)

            // Try to close if connected
            try {
                await api.close()
            } catch { }

            return NextResponse.json({
                success: false,
                error: apiError instanceof Error ? apiError.message : 'API connection failed',
            })
        }

    } catch (error) {
        console.error('[MikroTik Test] Error:', error)
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : 'Failed to test connection' },
            { status: 500 }
        )
    }
}
