import 'server-only'
import crypto from "crypto"
import { createClient } from "@/lib/supabase/server"
import { createUntypedAdminClient } from "@/lib/supabase/admin"
import { type User } from "@supabase/supabase-js"

export type UserRole = "SUPER_ADMIN" | "ADMIN" | "SUPERVISOR" | "PICKER" | "INSPECTOR" | "STORE" | "VENDOR"

const VALID_ROLES: ReadonlySet<string> = new Set<UserRole>([
  "SUPER_ADMIN",
  "ADMIN",
  "SUPERVISOR",
  "PICKER",
  "INSPECTOR",
  "STORE",
  "VENDOR",
])

export interface AuthenticatedUser extends User {
  role?: UserRole
  tenantId?: string | null
  aal?: "aal1" | "aal2" | null
  lastTotpVerifiedAt?: number | null
}

export interface PlatformAdminMfaOptions {
  /** Require a recent TOTP verification in JWT AMR claims (default: false for read, true for write/apply). */
  requireRecentStepUp?: boolean
  /** Max allowed age in seconds for recent TOTP step-up verification (default: 900s = 15m). */
  maxStepUpAgeSeconds?: number
}

export class AuthError extends Error {
  statusCode: number
  code?: string
  constructor(message: string, statusCode = 401, code?: string) {
    super(message)
    this.name = "AuthError"
    this.statusCode = statusCode
    this.code = code
  }
}

function parseTrustedRole(raw: unknown): UserRole | undefined {
  if (typeof raw !== "string") return undefined
  const normalized = raw.trim().toUpperCase()
  return VALID_ROLES.has(normalized) ? (normalized as UserRole) : undefined
}

/**
 * Resolves the authoritative role and active status for a user.
 * NEVER trusts user-editable `user_metadata`.
 * Reads `app_metadata` and verifies active profile in `public.users`.
 */
async function resolveAuthoritativeProfile(user: User): Promise<{
  role?: UserRole
  tenantId: string | null
  isActive: boolean
}> {
  const appMetaRole = parseTrustedRole(
    user.app_metadata?.role ?? user.app_metadata?.user_role
  )

  try {
    const admin = createUntypedAdminClient()
    const { data, error } = await admin
      .from("users")
      .select("role, status, tenant_id")
      .eq("id", user.id)
      .maybeSingle()

    if (!error && data) {
      const dbRole = parseTrustedRole(data.role)
      const isActive = (data.status ?? "ACTIVE") === "ACTIVE"
      return {
        role: dbRole ?? appMetaRole,
        tenantId: typeof data.tenant_id === "string" ? data.tenant_id : null,
        isActive,
      }
    }
  } catch {
    // Fallback to server-controlled app_metadata only when DB lookup is unavailable
  }

  return {
    role: appMetaRole,
    tenantId: typeof user.app_metadata?.tenant_id === "string" ? user.app_metadata.tenant_id : null,
    isActive: true,
  }
}

/**
 * Ensures the request is authenticated via Supabase session and active in public.users.
 * Throws AuthError if unauthenticated or inactive.
 */
export async function requireAuth(): Promise<AuthenticatedUser> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    throw new AuthError("Authentication required: Please sign in.", 401, "UNAUTHENTICATED")
  }

  const profile = await resolveAuthoritativeProfile(user)
  if (!profile.isActive) {
    throw new AuthError("Forbidden: Account is inactive.", 403, "ACCOUNT_INACTIVE")
  }

  return { ...user, role: profile.role, tenantId: profile.tenantId }
}

/**
 * Ensures the authenticated user has one of the allowed roles.
 * Throws AuthError if not authorized.
 */
export async function requireRole(allowedRoles: UserRole[]): Promise<AuthenticatedUser> {
  const user = await requireAuth()
  const role = user.role

  if (!role || !allowedRoles.includes(role)) {
    throw new AuthError(
      `Forbidden: Requires one of [${allowedRoles.join(", ")}] permissions.`,
      403,
      "INSUFFICIENT_ROLE"
    )
  }

  return user
}

/**
 * Requires ADMIN role for privileged system/master actions.
 * Platform SUPER_ADMIN also satisfies this requirement.
 */
export async function requireAdmin(): Promise<AuthenticatedUser> {
  return await requireRole(["SUPER_ADMIN", "ADMIN"])
}

/**
 * Requires Manager roles (SUPER_ADMIN, ADMIN or SUPERVISOR) for operational actions.
 */
export async function requireManager(): Promise<AuthenticatedUser> {
  return await requireRole(["SUPER_ADMIN", "ADMIN", "SUPERVISOR"])
}

/**
 * Strict Platform Control Plane guard (Phase 0 / DB Control Plane):
 * 1. Verifies ACTIVE SUPER_ADMIN in `public.users` (never trusts `user_metadata`).
 * 2. Requires enrolled & verified Google OTP (`currentLevel === 'aal2'`).
 * 3. For write/apply actions (`requireRecentStepUp: true`), verifies TOTP AMR
 *    timestamp is within `maxStepUpAgeSeconds` (default 15 minutes).
 */
export async function requirePlatformAdminWithMfa(
  options?: PlatformAdminMfaOptions
): Promise<AuthenticatedUser> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    throw new AuthError("Authentication required: Please sign in.", 401, "UNAUTHENTICATED")
  }

  // Strictly verify ACTIVE SUPER_ADMIN directly against public.users
  const admin = createUntypedAdminClient()
  const { data: dbProfile, error: profileErr } = await admin
    .from("users")
    .select("role, status, tenant_id")
    .eq("id", user.id)
    .maybeSingle()

  if (
    profileErr ||
    !dbProfile ||
    parseTrustedRole(dbProfile.role) !== "SUPER_ADMIN" ||
    dbProfile.status !== "ACTIVE"
  ) {
    throw new AuthError(
      "Forbidden: Platform SUPER_ADMIN privileges required.",
      403,
      "PLATFORM_ADMIN_REQUIRED"
    )
  }

  // Require verified MFA (AAL2) even if user has not enrolled TOTP yet
  const { data: aalData, error: aalErr } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (aalErr || !aalData || aalData.currentLevel !== "aal2") {
    throw new AuthError(
      "MFA required: Google OTP (AAL2) must be enrolled and verified to access DB Control Plane.",
      403,
      "MFA_AAL2_REQUIRED"
    )
  }

  // Extract most recent TOTP verification timestamp from AMR claims
  const amrEntries = Array.isArray(aalData.currentAuthenticationMethods)
    ? aalData.currentAuthenticationMethods
    : []
  let latestTotpTs: number | null = null
  for (const entry of amrEntries) {
    if (
      entry &&
      typeof entry === "object" &&
      entry.method === "totp" &&
      typeof entry.timestamp === "number"
    ) {
      if (latestTotpTs === null || entry.timestamp > latestTotpTs) {
        latestTotpTs = entry.timestamp
      }
    }
  }

  if (options?.requireRecentStepUp) {
    const maxAgeSec = options.maxStepUpAgeSeconds ?? 900
    const nowSec = Math.floor(Date.now() / 1000)
    if (latestTotpTs === null || nowSec - latestTotpTs > maxAgeSec) {
      throw new AuthError(
        `Step-up MFA required: Please re-verify Google OTP within the last ${Math.floor(maxAgeSec / 60)} minutes.`,
        403,
        "STEP_UP_MFA_REQUIRED"
      )
    }
  }

  return {
    ...user,
    role: "SUPER_ADMIN",
    tenantId: typeof dbProfile.tenant_id === "string" ? dbProfile.tenant_id : null,
    aal: "aal2",
    lastTotpVerifiedAt: latestTotpTs,
  }
}

/**
 * Validates internal API request secret using constant-time comparison.
 * Strictly requires INTERNAL_API_SECRET (never accepts SUPABASE_SERVICE_ROLE_KEY).
 */
export function verifyInternalSecret(requestSecret?: string | null): boolean {
  if (!requestSecret) return false

  const internalSecret = process.env.INTERNAL_API_SECRET
  if (!internalSecret) return false

  const expectedBuf = Buffer.from(internalSecret, "utf8")
  const providedBuf = Buffer.from(requestSecret, "utf8")

  if (expectedBuf.length !== providedBuf.length) {
    return false
  }

  return crypto.timingSafeEqual(expectedBuf, providedBuf)
}
