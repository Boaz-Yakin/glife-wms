-- ==============================================================================
-- Phase 0 (Part 1B - GLIFE-DISPATCH Shared Supabase Schema Migration)
-- Description: Migrates G LIFE INTERNAL DISPATCH (docs/glifedispatch/code.gs)
--              from Google Sheets into WMS Shared Supabase PostgreSQL.
--              External TLJ Source Sheet remains strictly READ-ONLY (import queue only).
-- Target: dispatch_vehicles, dispatch_drivers, dispatch_loads,
--         dispatch_master_reviews, dispatch_audit_logs, dispatch_tlj_sync_runs
-- Migration Date: 2026-12-11
-- Ref: docs/web-app/03_TRD.md Section 9.4
-- ==============================================================================

-- 1. Dispatch ENUM Types (idempotent)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dispatch_load_status') THEN
        CREATE TYPE public.dispatch_load_status AS ENUM (
            'DRAFT',
            'AWAITING_REPLY',
            'CONFIRMED',
            'CHANGE_REQUESTED',
            'REVIEW_REQUIRED',
            'CANCELLED'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dispatch_master_entity_type') THEN
        CREATE TYPE public.dispatch_master_entity_type AS ENUM ('TRUCK', 'DRIVER');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dispatch_review_status') THEN
        CREATE TYPE public.dispatch_review_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
    END IF;
END $$;

-- 2. Vehicle Master (replaces `vehicles` sheet tab)
CREATE TABLE IF NOT EXISTS public.dispatch_vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    truck_code VARCHAR(60) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    normalized_name VARCHAR(120) GENERATED ALWAYS AS (LOWER(TRIM(regexp_replace(display_name, '\s+', ' ', 'g')))) STORED,
    source_origin VARCHAR(30) NOT NULL DEFAULT 'INTERNAL' CHECK (source_origin IN ('INTERNAL', 'TLJ_SYNC')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dispatch_vehicles_code UNIQUE (tenant_id, truck_code),
    CONSTRAINT uq_dispatch_vehicles_norm UNIQUE (tenant_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_dispatch_vehicles_tenant_active
ON public.dispatch_vehicles (tenant_id, is_active);

-- 3. Driver Master (replaces `drivers` sheet tab)
CREATE TABLE IF NOT EXISTS public.dispatch_drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    driver_code VARCHAR(60) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    normalized_name VARCHAR(120) GENERATED ALWAYS AS (LOWER(TRIM(regexp_replace(display_name, '\s+', ' ', 'g')))) STORED,
    source_origin VARCHAR(30) NOT NULL DEFAULT 'INTERNAL' CHECK (source_origin IN ('INTERNAL', 'TLJ_SYNC')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dispatch_drivers_code UNIQUE (tenant_id, driver_code),
    CONSTRAINT uq_dispatch_drivers_norm UNIQUE (tenant_id, normalized_name)
);

CREATE INDEX IF NOT EXISTS idx_dispatch_drivers_tenant_active
ON public.dispatch_drivers (tenant_id, is_active);

-- 4. Dispatch Loads Ledger (replaces `loads` sheet tab + optional order_id FK for WMS/G-MANAGER matching)
CREATE TABLE IF NOT EXISTS public.dispatch_loads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    load_code VARCHAR(40) NOT NULL, -- e.g. GL-20261211-001
    dispatch_date DATE NOT NULL,
    vehicle_id UUID NOT NULL REFERENCES public.dispatch_vehicles(id) ON DELETE RESTRICT,
    driver_id UUID NOT NULL REFERENCES public.dispatch_drivers(id) ON DELETE RESTRICT,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    route TEXT NOT NULL,
    details TEXT,
    recipient_to TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    recipient_cc TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    status public.dispatch_load_status NOT NULL DEFAULT 'DRAFT',
    gmail_thread_id TEXT,
    sent_message_id TEXT,
    last_reply_at TIMESTAMPTZ,
    response_summary TEXT,
    last_checked_at TIMESTAMPTZ,
    conflict_overridden BOOLEAN NOT NULL DEFAULT FALSE,
    conflict_reason TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_by_email VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dispatch_loads_code UNIQUE (tenant_id, load_code),
    CONSTRAINT chk_dispatch_loads_conflict_reason CHECK (
        conflict_overridden = FALSE OR LENGTH(TRIM(COALESCE(conflict_reason, ''))) >= 5
    )
);

CREATE INDEX IF NOT EXISTS idx_dispatch_loads_tenant_date
ON public.dispatch_loads (tenant_id, dispatch_date DESC);

CREATE INDEX IF NOT EXISTS idx_dispatch_loads_conflict_scan
ON public.dispatch_loads (tenant_id, dispatch_date, vehicle_id, driver_id)
WHERE status <> 'CANCELLED';

CREATE INDEX IF NOT EXISTS idx_dispatch_loads_order_id
ON public.dispatch_loads (order_id)
WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_dispatch_loads_status
ON public.dispatch_loads (tenant_id, status, updated_at DESC);

-- 5. TLJ Read-Only Candidate Approval Queue (replaces `Master_Review` sheet tab)
--    TLJ source data NEVER writes directly to dispatch_vehicles/dispatch_drivers;
--    candidates enter here and require explicit admin approval.
CREATE TABLE IF NOT EXISTS public.dispatch_master_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    entity_type public.dispatch_master_entity_type NOT NULL,
    candidate_name VARCHAR(120) NOT NULL,
    normalized_name VARCHAR(120) GENERATED ALWAYS AS (LOWER(TRIM(regexp_replace(candidate_name, '\s+', ' ', 'g')))) STORED,
    source_ref VARCHAR(60) NOT NULL DEFAULT 'TLJ_LOADS_READONLY',
    status public.dispatch_review_status NOT NULL DEFAULT 'PENDING',
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    notes TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dispatch_master_reviews_pending
ON public.dispatch_master_reviews (tenant_id, entity_type, normalized_name)
WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_dispatch_master_reviews_status
ON public.dispatch_master_reviews (tenant_id, status, detected_at DESC);

-- 6. Immutable Dispatch Audit Trail (replaces `audit` sheet tab)
CREATE TABLE IF NOT EXISTS public.dispatch_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    load_id UUID REFERENCES public.dispatch_loads(id) ON DELETE SET NULL,
    load_code VARCHAR(40),
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    actor_email VARCHAR(255),
    action VARCHAR(60) NOT NULL,
    detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dispatch_audit_logs_tenant_created
ON public.dispatch_audit_logs (tenant_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_dispatch_audit_logs_immutable ON public.dispatch_audit_logs;
CREATE TRIGGER trg_dispatch_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.dispatch_audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.trg_prevent_append_only_mutation();

-- 7. TLJ Read-Only Sync Execution History (observability for DB Control Plane)
CREATE TABLE IF NOT EXISTS public.dispatch_tlj_sync_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    source_sheet_id VARCHAR(120) NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS', 'PARTIAL', 'FAILED')),
    rows_scanned INT NOT NULL DEFAULT 0,
    new_candidates_added INT NOT NULL DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_dispatch_tlj_sync_runs_tenant_started
ON public.dispatch_tlj_sync_runs (tenant_id, started_at DESC);

-- ==============================================================================
-- 8. Strict Tenant-Isolated RLS (TO authenticated ONLY — zero anon access!)
-- ==============================================================================
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN SELECT unnest(ARRAY[
        'dispatch_vehicles',
        'dispatch_drivers',
        'dispatch_loads',
        'dispatch_master_reviews',
        'dispatch_tlj_sync_runs'
    ])
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS "dispatch_tenant_isolation" ON public.%I', tbl);
        EXECUTE format(
            'CREATE POLICY "dispatch_tenant_isolation" ON public.%I
             FOR ALL
             TO authenticated
             USING (
                 public.is_platform_super_admin()
                 OR tenant_id = public.get_current_tenant_id()
             )
             WITH CHECK (
                 public.is_platform_super_admin()
                 OR tenant_id = public.get_current_tenant_id()
             )',
            tbl
        );
    END LOOP;
END $$;

-- dispatch_audit_logs: authenticated SELECT for own tenant, INSERT strictly service_role
ALTER TABLE public.dispatch_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatch_audit_logs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dispatch_audit_select" ON public.dispatch_audit_logs;
CREATE POLICY "dispatch_audit_select"
ON public.dispatch_audit_logs
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR tenant_id = public.get_current_tenant_id()
);

DROP POLICY IF EXISTS "dispatch_audit_insert_service" ON public.dispatch_audit_logs;
CREATE POLICY "dispatch_audit_insert_service"
ON public.dispatch_audit_logs
FOR INSERT
TO service_role
WITH CHECK (true);

-- ==============================================================================
-- 9. Concurrency-Safe Dispatch RPCs (replaces Apps Script LockService)
-- ==============================================================================

-- 9.1 Same-date vehicle/driver conflict detector (replaces code.gs#findDispatchConflicts_)
CREATE OR REPLACE FUNCTION public.check_dispatch_conflicts(
    p_tenant_id UUID,
    p_dispatch_date DATE,
    p_vehicle_id UUID,
    p_driver_id UUID,
    p_exclude_load_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_conflicts JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'load_id', l.id,
        'load_code', l.load_code,
        'status', l.status,
        'route', l.route,
        'truck_conflict', (l.vehicle_id = p_vehicle_id),
        'driver_conflict', (l.driver_id = p_driver_id)
    ) ORDER BY l.load_code), '[]'::jsonb)
    INTO v_conflicts
    FROM public.dispatch_loads l
    WHERE l.tenant_id = p_tenant_id
      AND l.dispatch_date = p_dispatch_date
      AND l.status <> 'CANCELLED'
      AND (p_exclude_load_id IS NULL OR l.id <> p_exclude_load_id)
      AND (l.vehicle_id = p_vehicle_id OR l.driver_id = p_driver_id);

    RETURN jsonb_build_object(
        'requires_approval', (jsonb_array_length(v_conflicts) > 0),
        'conflict_count', jsonb_array_length(v_conflicts),
        'conflicts', v_conflicts
    );
END;
$$;

REVOKE ALL ON FUNCTION public.check_dispatch_conflicts(UUID, DATE, UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_dispatch_conflicts(UUID, DATE, UUID, UUID, UUID) TO authenticated, service_role;

-- 9.2 Atomic TLJ Master Review approval/rejection (replaces code.gs#reviewTLJMaster + LockService)
CREATE OR REPLACE FUNCTION public.approve_dispatch_master_review(
    p_review_id UUID,
    p_decision TEXT,
    p_actor_id UUID,
    p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_review RECORD;
    v_code TEXT;
    v_target_id UUID;
    v_actor_name TEXT;
BEGIN
    IF p_decision NOT IN ('APPROVED', 'REJECTED') THEN
        RAISE EXCEPTION 'Invalid decision: must be APPROVED or REJECTED';
    END IF;
    IF p_actor_id IS NULL THEN
        RAISE EXCEPTION 'p_actor_id is required';
    END IF;

    -- Row-level lock replaces Apps Script LockService.getScriptLock()
    SELECT * INTO v_review
    FROM public.dispatch_master_reviews
    WHERE id = p_review_id
    FOR UPDATE NOWAIT;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review entry not found';
    END IF;
    IF v_review.status <> 'PENDING' THEN
        RAISE EXCEPTION 'Review entry already processed (status: %)', v_review.status;
    END IF;

    SELECT COALESCE(TRIM(first_name || ' ' || COALESCE(last_name, '')), 'Admin')
    INTO v_actor_name
    FROM public.users
    WHERE id = p_actor_id;

    IF p_decision = 'APPROVED' THEN
        v_code := 'TLJ-'
            || CASE WHEN v_review.entity_type = 'TRUCK' THEN 'TRUCK-' ELSE 'DRV-' END
            || UPPER(SUBSTRING(md5(v_review.entity_type::TEXT || '|' || v_review.normalized_name), 1, 12));

        IF v_review.entity_type = 'TRUCK' THEN
            INSERT INTO public.dispatch_vehicles (
                tenant_id, truck_code, display_name, source_origin, is_active
            ) VALUES (
                v_review.tenant_id, v_code, TRIM(v_review.candidate_name), 'TLJ_SYNC', TRUE
            )
            ON CONFLICT (tenant_id, normalized_name)
            DO UPDATE SET is_active = TRUE, updated_at = NOW()
            RETURNING id INTO v_target_id;
        ELSE
            INSERT INTO public.dispatch_drivers (
                tenant_id, driver_code, display_name, source_origin, is_active
            ) VALUES (
                v_review.tenant_id, v_code, TRIM(v_review.candidate_name), 'TLJ_SYNC', TRUE
            )
            ON CONFLICT (tenant_id, normalized_name)
            DO UPDATE SET is_active = TRUE, updated_at = NOW()
            RETURNING id INTO v_target_id;
        END IF;
    END IF;

    UPDATE public.dispatch_master_reviews
    SET status = p_decision::public.dispatch_review_status,
        reviewed_at = NOW(),
        reviewed_by = p_actor_id,
        notes = COALESCE(NULLIF(TRIM(p_notes), ''), 'Reviewed via GLIFE-WEB-APP')
    WHERE id = p_review_id;

    INSERT INTO public.dispatch_audit_logs (
        tenant_id, actor_id, action, detail
    ) VALUES (
        v_review.tenant_id,
        p_actor_id,
        'TLJ_MASTER_' || p_decision,
        v_review.entity_type::TEXT || ': ' || v_review.candidate_name
    );

    INSERT INTO public.audit_logs (
        tenant_id,
        actor_id,
        actor_name,
        actor_role,
        source_app,
        action_type,
        entity_type,
        entity_id,
        description,
        diff_data
    ) VALUES (
        v_review.tenant_id,
        p_actor_id,
        COALESCE(v_actor_name, 'Admin'),
        'SUPER_ADMIN',
        'GLIFE-DISPATCH',
        'SECURITY_POLICY_UPDATE',
        'SYSTEM',
        p_review_id::TEXT,
        'TLJ Master candidate ' || p_decision || ': ' || v_review.entity_type::TEXT || ' - ' || v_review.candidate_name,
        jsonb_build_object(
            'entity_type', v_review.entity_type,
            'candidate_name', v_review.candidate_name,
            'decision', p_decision,
            'master_id', v_target_id,
            'code', v_code
        )
    );

    RETURN jsonb_build_object(
        'ok', true,
        'decision', p_decision,
        'master_id', v_target_id,
        'code', v_code
    );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_dispatch_master_review(UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_dispatch_master_review(UUID, TEXT, UUID, TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
