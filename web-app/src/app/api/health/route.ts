import { checkPublicLiveness } from '@/services/db-control/health.service'

export const dynamic = 'force-dynamic'

/**
 * Minimal unauthenticated liveness endpoint (P0-7).
 * Intentionally omits memory stats, runtime version, and raw DB error messages.
 * For detailed DB telemetry and security lint, use GET /api/admin/db/health (SUPER_ADMIN + AAL2).
 */
export async function GET() {
  const result = await checkPublicLiveness()

  return Response.json(
    {
      status: result.ok ? 'OK' : 'UNAVAILABLE',
      timestamp: new Date().toISOString(),
    },
    {
      status: result.ok ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'X-SLA-Status': result.ok ? 'HEALTHY' : 'UNHEALTHY',
        'X-Response-Time-Ms': String(result.responseTimeMs),
      },
    }
  )
}
