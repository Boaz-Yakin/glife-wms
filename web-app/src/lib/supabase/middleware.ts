import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { resolveTenantFromHost } from '@/lib/tenant/resolver'

const VALID_ROLES = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'SUPERVISOR',
  'PICKER',
  'INSPECTOR',
  'STORE',
  'VENDOR',
])

function extractAppMetadataRole(user: { app_metadata?: Record<string, unknown> }): string | undefined {
  const raw = user.app_metadata?.role ?? user.app_metadata?.user_role
  if (typeof raw !== 'string') return undefined
  const normalized = raw.trim().toUpperCase()
  return VALID_ROLES.has(normalized) ? normalized : undefined
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // Allow public liveness probe, private Vercel Schedule triggers, and static/auth callback assets
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/schedules') ||
    pathname === '/api/health' ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  // 테넌트 호스트네임 식별 및 컨텍스트 주입
  const host = request.headers.get('host') || 'localhost'
  const tenant = await resolveTenantFromHost(host)

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-tenant-id', tenant.tenantId)
  requestHeaders.set('x-tenant-code', tenant.code)

  let supabaseResponse = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  })

  supabaseResponse.headers.set('x-tenant-id', tenant.tenantId)
  supabaseResponse.headers.set('x-tenant-code', tenant.code)
  supabaseResponse.cookies.set('wms_tenant_code', tenant.code, { path: '/' })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          })
          supabaseResponse.headers.set('x-tenant-id', tenant.tenantId)
          supabaseResponse.headers.set('x-tenant-code', tenant.code)
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const url = request.nextUrl.clone()
  const isDbControlApi = pathname.startsWith('/api/admin/db')
  const isDbControlMfaGate = pathname === '/admin/db-mfa'
  const isDbControlPage = pathname === '/admin/db' || pathname.startsWith('/admin/db/')

  if (!user && !pathname.startsWith('/login')) {
    if (isDbControlApi) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (user) {
    const requiresPasswordChange = user.user_metadata?.requires_password_change === true

    if (requiresPasswordChange && pathname !== '/change-password') {
      url.pathname = '/change-password'
      return NextResponse.redirect(url)
    }

    if (!requiresPasswordChange && pathname === '/change-password') {
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }

    // NEVER trust user_metadata for role (user-modifiable via auth.updateUser).
    // Resolve from server-controlled app_metadata, falling back to public.users lookup.
    let role = extractAppMetadataRole(user)
    let isActive = true

    if (!role || isDbControlPage || isDbControlApi || isDbControlMfaGate) {
      const { data: profile } = await supabase
        .from('users')
        .select('role, status')
        .eq('id', user.id)
        .maybeSingle()

      if (profile) {
        if (typeof profile.role === 'string') {
          const dbRole = profile.role.trim().toUpperCase()
          if (VALID_ROLES.has(dbRole)) {
            role = dbRole
          }
        }
        if (profile.status && profile.status !== 'ACTIVE') {
          isActive = false
        }
      }
    }

    if (!isActive || role === 'PICKER' || role === 'INSPECTOR') {
      if (isDbControlApi) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      url.pathname = '/login'
      return NextResponse.redirect(url)
    }

    // MFA Level Check (Google Authenticator / TOTP)
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    const isMfaPending = aalData?.nextLevel === 'aal2' && aalData?.currentLevel !== 'aal2'

    if (isMfaPending) {
      if (isDbControlApi) {
        return NextResponse.json({ error: 'MFA verification (AAL2) required' }, { status: 403 })
      }
      if (pathname !== '/login') {
        url.pathname = '/login'
        return NextResponse.redirect(url)
      }
      return supabaseResponse
    }

    // Strict Platform Control Plane protection (/admin/db/*, /admin/db-mfa, /api/admin/db/*)
    // Requires SUPER_ADMIN; /admin/db/* and /api/admin/db/* also require verified AAL2
    if (isDbControlPage || isDbControlApi || isDbControlMfaGate) {
      if (role !== 'SUPER_ADMIN') {
        if (isDbControlApi) {
          return NextResponse.json({ error: 'Forbidden: SUPER_ADMIN required' }, { status: 403 })
        }
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }

      if ((isDbControlPage || isDbControlApi) && aalData?.currentLevel !== 'aal2') {
        if (isDbControlApi) {
          return NextResponse.json(
            { error: 'MFA enrollment & AAL2 verification required for DB Control Plane' },
            { status: 403 }
          )
        }
        url.pathname = '/admin/db-mfa'
        url.search = ''
        url.searchParams.set('next', pathname)
        return NextResponse.redirect(url)
      }
    }

    if (role === 'SUPERVISOR') {
      if (
        pathname.startsWith('/master') ||
        pathname.startsWith('/settings/users')
      ) {
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
      }
    }

    // 온보딩 미완료 테넌트의 관리자 접근 시 온보딩 마법사로 자동 유도
    if (
      tenant.settings.onboarding_completed === false &&
      (role === 'ADMIN' || role === 'SUPER_ADMIN') &&
      !pathname.startsWith('/onboarding') &&
      !pathname.startsWith('/settings') &&
      !pathname.startsWith('/api')
    ) {
      url.pathname = '/onboarding'
      return NextResponse.redirect(url)
    }

    if (pathname === '/') {
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }

    if (pathname === '/login') {
      url.pathname = '/dashboard'
      return NextResponse.redirect(url)
    }
  }

  return supabaseResponse
}
