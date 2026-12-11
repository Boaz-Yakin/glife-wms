import { requirePlatformAdminWithMfa, AuthError } from '@/lib/auth/guard'
import { getPlatformDbHealth } from '@/services/db-control/health.service'

export const dynamic = 'force-dynamic'

/**
 * Authenticated Platform Control Plane health, telemetry, locks & security lint endpoint.
 * Strictly requires ACTIVE SUPER_ADMIN + verified Google OTP (AAL2).
 */
export async function GET() {
  try {
    await requirePlatformAdminWithMfa()
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return Response.json(
        { error: err.message, code: err.code ?? 'UNAUTHORIZED' },
        { status: err.statusCode, headers: { 'Cache-Control': 'no-store' } }
      )
    }
    return Response.json(
      { error: 'Unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const report = await getPlatformDbHealth()
  const httpStatus = report.status === 'UNHEALTHY' ? 503 : 200

  return Response.json(report, {
    status: httpStatus,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      'X-SLA-Status': report.status,
    },
  })
}
