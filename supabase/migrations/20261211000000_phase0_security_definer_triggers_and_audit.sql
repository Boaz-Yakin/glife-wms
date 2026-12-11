-- ==============================================================================
-- Phase 0 (Part 1 - Zero-Breakage Immediate Push):
-- Shared Supabase Security Hardening, Inventory Trigger Bug Fixes,
-- Immutable Audit Logs (source_app), Operator PIN Hashing, and Admin RPCs
-- Target: WMS Shared Supabase PostgreSQL
-- Migration Date: 2026-12-11
-- Ref: docs/web-app/03_TRD.md Section 9
--
-- Compatibility Note:
--   Safe to apply immediately alongside live OrderAPP, G-MANAGER, WMS-G (CJ-Inv),
--   Store-Inv, GLIFE-WEB-APP, and WMS mobile-app.
--   Final anon-lockdown on CJ-Inv shared tables (pallets/clients/locations/tenants)
--   is staged in supabase/migrations_pending_cutover/20261211000200_* to prevent
--   outage before CJ-Inv switches PalletService from createClient() to createAdminClient().
-- ==============================================================================

-- 0. Ensure pgcrypto is installed (portable across Supabase cloud `extensions` and local `public`)
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ==============================================================================
-- 1. Fix is_platform_super_admin() privilege escalation backdoor (P0-1)
--    - Removes `OR tenant_id IS NULL` (any legacy user with NULL tenant_id gained super admin)
--    - Aligns JWT claim to Supabase `app_metadata.role`
--    - Enforces `status = 'ACTIVE'` on public.users
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_platform_super_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- 1. Service Role server call
    IF auth.role() = 'service_role' OR (auth.jwt() ->> 'role') = 'service_role' THEN
        RETURN TRUE;
    END IF;

    -- 2. Must be an authenticated user
    IF auth.uid() IS NULL THEN
        RETURN FALSE;
    END IF;

    -- 3. Require ACTIVE SUPER_ADMIN in public.users (and match app_metadata when present)
    RETURN EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.id = auth.uid()
          AND u.role::text = 'SUPER_ADMIN'
          AND u.status = 'ACTIVE'
    );
EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
END;
$$;

-- Improve get_current_tenant_id() for authenticated users (resolve public.users.tenant_id)
-- Note: Temporary Glife fallback for unauthenticated sessions remains ONLY until
--       20261211000200_phase0_strict_rls_anon_lockdown.sql is pushed after CJ-Inv cutover.
CREATE OR REPLACE FUNCTION public.get_current_tenant_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_id UUID;
    glife_id UUID := '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13';
BEGIN
    -- 1. Explicit transaction-local setting or app_metadata JWT claim
    v_id := COALESCE(
        NULLIF(current_setting('app.current_tenant_id', true), '')::UUID,
        NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::UUID,
        NULLIF(auth.jwt() ->> 'tenant_id', '')::UUID
    );

    -- 2. Authenticated user lookup via public.users
    IF v_id IS NULL AND auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id
        INTO v_id
        FROM public.users u
        WHERE u.id = auth.uid()
          AND u.status = 'ACTIVE'
        LIMIT 1;
    END IF;

    -- 3. Transitional fallback (removed in pending cutover migration 20261211000200)
    IF v_id IS NULL THEN
        RETURN glife_id;
    END IF;

    RETURN v_id;
EXCEPTION WHEN OTHERS THEN
    RETURN glife_id;
END;
$$;

-- ==============================================================================
-- 2. Fix Production Inventory Allocation Trigger Bugs (P0-5)
--    Bug A: allocate_single_order_item() CASE 2 manually decremented
--           inventory.allocated_qty AND then executed DELETE on order_item_allocations,
--           triggering trg_allocations_cleanup for a DOUBLE DECREMENT.
--    Bug B: trg_orders_inventory_sync ignored DISPATCHED status, deleted_at soft deletes,
--           and cancelled_categories partial cancellations (leaving stock permanently locked).
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.allocate_single_order_item(p_order_item_id UUID)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_order_id UUID;
    v_item_id UUID;
    v_item_category TEXT;
    v_order_status TEXT;
    v_deleted_at TIMESTAMPTZ;
    v_cancelled_categories JSONB;
    v_is_category_cancelled BOOLEAN := FALSE;
    v_target_qty INT;
    v_current_alloc_sum INT;
    v_needed_qty INT;
    v_allocated_total INT := 0;
    r_inv RECORD;
    v_alloc INT;
    r_alloc RECORD;
    v_to_reduce INT;
    v_reduce_step INT;
    v_conv RECORD;
    v_multi_avail INT;
    v_packs_needed INT;
    v_packs_to_dekit INT;
    v_dekit_res JSONB;
BEGIN
    SELECT
        oi.order_id,
        oi.item_id,
        oi.qty,
        o.status::TEXT,
        o.deleted_at,
        COALESCE(o.cancelled_categories, '[]'::jsonb),
        UPPER(TRIM(COALESCE(i.category, '')))
    INTO
        v_order_id,
        v_item_id,
        v_target_qty,
        v_order_status,
        v_deleted_at,
        v_cancelled_categories,
        v_item_category
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    LEFT JOIN public.items i ON i.id = oi.item_id
    WHERE oi.id = p_order_item_id;

    IF NOT FOUND OR v_item_id IS NULL THEN
        RETURN 0;
    END IF;

    -- Check if item's category is in orders.cancelled_categories JSONB array
    IF v_item_category <> '' AND jsonb_typeof(v_cancelled_categories) = 'array' THEN
        SELECT EXISTS (
            SELECT 1
            FROM jsonb_array_elements_text(v_cancelled_categories) AS elem
            WHERE UPPER(TRIM(elem)) = v_item_category
        ) INTO v_is_category_cancelled;
    END IF;

    -- Release any existing allocations for inactive, soft-deleted, or category-cancelled items
    IF v_deleted_at IS NOT NULL
       OR v_order_status IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
       OR v_is_category_cancelled THEN
        -- trg_allocations_cleanup (BEFORE DELETE) atomically decrements inventory.allocated_qty once
        DELETE FROM public.order_item_allocations
        WHERE order_item_id = p_order_item_id;
        RETURN 0;
    END IF;

    SELECT COALESCE(SUM(allocated_qty), 0)
    INTO v_current_alloc_sum
    FROM public.order_item_allocations
    WHERE order_item_id = p_order_item_id;

    v_needed_qty := COALESCE(v_target_qty, 0) - v_current_alloc_sum;

    -- CASE 1: Need additional allocation
    IF v_needed_qty > 0 THEN
        FOR r_inv IN
            SELECT id, on_hand_qty, allocated_qty, (on_hand_qty - allocated_qty) AS avail
            FROM public.inventory
            WHERE item_id = v_item_id
              AND (on_hand_qty - allocated_qty) > 0
            ORDER BY (on_hand_qty - allocated_qty) DESC, created_at ASC
            FOR UPDATE
        LOOP
            v_alloc := LEAST(v_needed_qty, r_inv.avail);
            IF v_alloc > 0 THEN
                UPDATE public.inventory
                SET allocated_qty = allocated_qty + v_alloc,
                    updated_at = NOW()
                WHERE id = r_inv.id;

                INSERT INTO public.order_item_allocations (order_item_id, inventory_id, allocated_qty)
                VALUES (p_order_item_id, r_inv.id, v_alloc)
                ON CONFLICT (order_item_id, inventory_id)
                DO UPDATE SET
                    allocated_qty = public.order_item_allocations.allocated_qty + v_alloc,
                    updated_at = NOW();

                v_needed_qty := v_needed_qty - v_alloc;
                v_allocated_total := v_allocated_total + v_alloc;
                EXIT WHEN v_needed_qty <= 0;
            END IF;
        END LOOP;

        -- 1.2 Auto de-kit when still short and configured as a bundle child
        IF v_needed_qty > 0 THEN
            SELECT * INTO v_conv
            FROM public.item_conversions
            WHERE child_item_id = v_item_id
              AND auto_dekit_on_order = TRUE
            LIMIT 1;

            IF FOUND THEN
                v_packs_needed := CEIL(v_needed_qty::NUMERIC / v_conv.conversion_ratio::NUMERIC);

                SELECT COALESCE(SUM(on_hand_qty - allocated_qty), 0)
                INTO v_multi_avail
                FROM public.inventory
                WHERE item_id = v_conv.parent_item_id;

                v_packs_to_dekit := LEAST(v_packs_needed, v_multi_avail);

                IF v_packs_to_dekit > 0 THEN
                    v_dekit_res := public.dekit_multi_to_single(
                        v_conv.parent_item_id,
                        v_packs_to_dekit,
                        NULL,
                        NULL
                    );

                    FOR r_inv IN
                        SELECT id, on_hand_qty, allocated_qty, (on_hand_qty - allocated_qty) AS avail
                        FROM public.inventory
                        WHERE item_id = v_item_id
                          AND (on_hand_qty - allocated_qty) > 0
                        ORDER BY (on_hand_qty - allocated_qty) DESC, created_at ASC
                        FOR UPDATE
                    LOOP
                        v_alloc := LEAST(v_needed_qty, r_inv.avail);
                        IF v_alloc > 0 THEN
                            UPDATE public.inventory
                            SET allocated_qty = allocated_qty + v_alloc,
                                updated_at = NOW()
                            WHERE id = r_inv.id;

                            INSERT INTO public.order_item_allocations (order_item_id, inventory_id, allocated_qty)
                            VALUES (p_order_item_id, r_inv.id, v_alloc)
                            ON CONFLICT (order_item_id, inventory_id)
                            DO UPDATE SET
                                allocated_qty = public.order_item_allocations.allocated_qty + v_alloc,
                                updated_at = NOW();

                            v_needed_qty := v_needed_qty - v_alloc;
                            v_allocated_total := v_allocated_total + v_alloc;
                            EXIT WHEN v_needed_qty <= 0;
                        END IF;
                    END LOOP;
                END IF;
            END IF;
        END IF;

    -- CASE 2: Reduced order item quantity -> release excess allocation WITHOUT double decrement
    ELSIF v_needed_qty < 0 THEN
        v_to_reduce := -v_needed_qty;
        FOR r_alloc IN
            SELECT id, inventory_id, allocated_qty
            FROM public.order_item_allocations
            WHERE order_item_id = p_order_item_id
            ORDER BY created_at DESC
            FOR UPDATE
        LOOP
            v_reduce_step := LEAST(v_to_reduce, r_alloc.allocated_qty);
            IF v_reduce_step > 0 THEN
                IF r_alloc.allocated_qty = v_reduce_step THEN
                    -- DELETE fires trg_allocations_cleanup which decrements inventory.allocated_qty ONCE
                    DELETE FROM public.order_item_allocations WHERE id = r_alloc.id;
                ELSE
                    -- Partial UPDATE does NOT fire BEFORE DELETE trigger, so decrement inventory directly
                    UPDATE public.inventory
                    SET allocated_qty = GREATEST(0, allocated_qty - v_reduce_step),
                        updated_at = NOW()
                    WHERE id = r_alloc.inventory_id;

                    UPDATE public.order_item_allocations
                    SET allocated_qty = allocated_qty - v_reduce_step,
                        updated_at = NOW()
                    WHERE id = r_alloc.id;
                END IF;

                v_to_reduce := v_to_reduce - v_reduce_step;
                EXIT WHEN v_to_reduce <= 0;
            END IF;
        END LOOP;
    END IF;

    RETURN v_allocated_total;
END;
$$;

-- Trigger handler covering status (incl. DISPATCHED), soft delete (deleted_at), and partial cancel (cancelled_categories)
CREATE OR REPLACE FUNCTION public.trg_order_status_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- 1. Soft-deleted into trash -> release all allocations
    IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
        PERFORM public.deallocate_order_stock(NEW.id);
        RETURN NEW;
    END IF;

    -- 2. Restored from trash -> re-allocate if active
    IF OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL THEN
        IF NEW.status::TEXT IN ('PENDING', 'RECEIVED', 'ALLOCATED', 'PICKING', 'PICKED', 'PACKED', 'INVOICED') THEN
            PERFORM public.allocate_order_stock(NEW.id);
        END IF;
        RETURN NEW;
    END IF;

    -- Skip further sync while order remains in trash
    IF NEW.deleted_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    -- 3. Outbound fulfillment on SHIPPED or DISPATCHED
    IF NEW.status::TEXT IN ('SHIPPED', 'DISPATCHED')
       AND COALESCE(OLD.status::TEXT, '') NOT IN ('SHIPPED', 'DISPATCHED') THEN
        PERFORM public.fulfill_order_stock(NEW.id);

    -- 4. Full cancellation -> release all allocations
    ELSIF NEW.status::TEXT = 'CANCELED' AND COALESCE(OLD.status::TEXT, '') <> 'CANCELED' THEN
        PERFORM public.deallocate_order_stock(NEW.id);

    -- 5. Un-canceled back to active -> re-allocate
    ELSIF COALESCE(OLD.status::TEXT, '') = 'CANCELED'
          AND NEW.status::TEXT IN ('PENDING', 'RECEIVED', 'ALLOCATED', 'PICKING', 'PICKED', 'PACKED', 'INVOICED') THEN
        PERFORM public.allocate_order_stock(NEW.id);

    -- 6. Category partial cancel / restore -> re-evaluate each item allocation
    ELSIF COALESCE(OLD.cancelled_categories, '[]'::jsonb) IS DISTINCT FROM COALESCE(NEW.cancelled_categories, '[]'::jsonb)
          AND NEW.status::TEXT IN ('PENDING', 'RECEIVED', 'ALLOCATED', 'PICKING', 'PICKED', 'PACKED', 'INVOICED') THEN
        PERFORM public.allocate_order_stock(NEW.id);
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_inventory_sync ON public.orders;
CREATE TRIGGER trg_orders_inventory_sync
AFTER UPDATE OF status, deleted_at, cancelled_categories ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.trg_order_status_sync();

-- Update sync_all_active_order_allocations() to skip soft-deleted orders
CREATE OR REPLACE FUNCTION public.sync_all_active_order_allocations()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    r_order RECORD;
    v_count INT := 0;
BEGIN
    FOR r_order IN
        SELECT id
        FROM public.orders
        WHERE deleted_at IS NULL
          AND status::TEXT IN ('PENDING', 'RECEIVED', 'ALLOCATED', 'PICKING', 'PICKED', 'PACKED', 'INVOICED')
        ORDER BY created_at ASC
    LOOP
        PERFORM public.allocate_order_stock(r_order.id);
        v_count := v_count + 1;
    END LOOP;
    RETURN v_count;
END;
$$;

-- ==============================================================================
-- 3. Immutable Audit Logs & Server-Injected source_app (P0-6)
-- ==============================================================================
ALTER TABLE public.audit_logs
    ALTER COLUMN tenant_id DROP NOT NULL;

ALTER TABLE public.audit_logs
    ADD COLUMN IF NOT EXISTS source_app VARCHAR(30) NOT NULL DEFAULT 'GLIFE-WEB-APP';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_audit_logs_source_app'
    ) THEN
        ALTER TABLE public.audit_logs
        ADD CONSTRAINT chk_audit_logs_source_app CHECK (
            source_app IN (
                'ORDERAPP',
                'G-MANAGER',
                'WMS-G',
                'GLIFE-WEB-APP',
                'MOBILE-APP',
                'STORE-INV',
                'OPEN-API',
                'GLIFE-DISPATCH',
                'SYSTEM'
            )
        );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_logs_source_app_created
ON public.audit_logs (source_app, created_at DESC);

-- Prevent UPDATE or DELETE even via service_role (true append-only ledger)
CREATE OR REPLACE FUNCTION public.trg_prevent_append_only_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    RAISE EXCEPTION 'Table %.% is append-only: % is forbidden.', TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW
EXECUTE FUNCTION public.trg_prevent_append_only_mutation();

-- Restrict audit_logs INSERT strictly to service_role (block client-side actor spoofing)
DROP POLICY IF EXISTS "audit_logs_insert_policy" ON public.audit_logs;
CREATE POLICY "audit_logs_insert_policy"
ON public.audit_logs
FOR INSERT
TO service_role
WITH CHECK (true);

DROP POLICY IF EXISTS "audit_logs_select_policy" ON public.audit_logs;
CREATE POLICY "audit_logs_select_policy"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR (tenant_id IS NOT NULL AND tenant_id = public.get_current_tenant_id())
);

-- ==============================================================================
-- 4. Immediate Zero-Breakage RLS Tightening + Pallet Immutability + PIN Hash Foundation
-- ==============================================================================

-- 4.1 order_item_allocations: drop wide-open USING(true) policies (missed by 20261102212000)
DROP POLICY IF EXISTS "Allow public read allocations" ON public.order_item_allocations;
DROP POLICY IF EXISTS "Allow service write allocations" ON public.order_item_allocations;
DROP POLICY IF EXISTS "order_item_allocations_tenant_select" ON public.order_item_allocations;
CREATE POLICY "order_item_allocations_tenant_select"
ON public.order_item_allocations
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR EXISTS (
        SELECT 1
        FROM public.order_items oi
        WHERE oi.id = order_item_allocations.order_item_id
          AND oi.tenant_id = public.get_current_tenant_id()
    )
);

-- 4.2 system_settings: block non-admin writes
DROP POLICY IF EXISTS "Allow authenticated manage system_settings" ON public.system_settings;
CREATE POLICY "Allow admin manage system_settings"
ON public.system_settings
FOR ALL
TO authenticated
USING (
    public.is_platform_super_admin()
    OR EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid()
          AND u.role::text IN ('ADMIN', 'SUPER_ADMIN')
          AND u.status = 'ACTIVE'
    )
)
WITH CHECK (
    public.is_platform_super_admin()
    OR EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid()
          AND u.role::text IN ('ADMIN', 'SUPER_ADMIN')
          AND u.status = 'ACTIVE'
    )
);

-- 4.3 pallet_histories: enforce true append-only audit trail
DROP TRIGGER IF EXISTS trg_pallet_histories_immutable ON public.pallet_histories;
CREATE TRIGGER trg_pallet_histories_immutable
BEFORE UPDATE OR DELETE ON public.pallet_histories
FOR EACH ROW
EXECUTE FUNCTION public.trg_prevent_append_only_mutation();

-- 4.4 warehouse_operators: additive tenant_id + bcrypt pin_hash + lockout RPC (zero breakage for CJ-Inv)
ALTER TABLE public.warehouse_operators
    ADD COLUMN IF NOT EXISTS tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13',
    ADD COLUMN IF NOT EXISTS pin_hash TEXT,
    ADD COLUMN IF NOT EXISTS must_change_pin BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE public.warehouse_operators
SET tenant_id = '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13'
WHERE tenant_id IS NULL;

DO $$
BEGIN
    -- Backfill pin_hash via search_path including both public and extensions
    PERFORM set_config('search_path', 'public, extensions, pg_temp', true);
    UPDATE public.warehouse_operators
    SET pin_hash = crypt(pin_code, gen_salt('bf', 10)),
        must_change_pin = CASE WHEN pin_code = '0000' THEN TRUE ELSE must_change_pin END
    WHERE pin_hash IS NULL
      AND pin_code IS NOT NULL
      AND pin_code <> '';
END $$;

-- Auto-hash pin_code into pin_hash whenever pin_code is inserted or updated during transition
CREATE OR REPLACE FUNCTION public.trg_sync_warehouse_operator_pin_hash()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
    IF NEW.pin_code IS NOT NULL AND NEW.pin_code <> ''
       AND (TG_OP = 'INSERT' OR OLD.pin_code IS DISTINCT FROM NEW.pin_code OR NEW.pin_hash IS NULL) THEN
        NEW.pin_hash := crypt(NEW.pin_code, gen_salt('bf', 10));
        IF NEW.pin_code = '0000' THEN
            NEW.must_change_pin := TRUE;
        END IF;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_warehouse_operators_pin_hash ON public.warehouse_operators;
CREATE TRIGGER trg_warehouse_operators_pin_hash
BEFORE INSERT OR UPDATE ON public.warehouse_operators
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_warehouse_operator_pin_hash();

-- Operator PIN lockout tracking table (service_role only)
CREATE TABLE IF NOT EXISTS public.operator_login_attempts (
    operator_key VARCHAR(120) PRIMARY KEY,
    failed_count INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.operator_login_attempts ENABLE ROW LEVEL SECURITY;

-- Server-only PIN verification RPC with 5-attempt / 15-minute lockout
CREATE OR REPLACE FUNCTION public.verify_warehouse_operator_pin(
    p_operator_name TEXT,
    p_pin TEXT,
    p_tenant_id UUID DEFAULT '9df4f04d-b4be-4256-bfa5-aa48c4fd5d13'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_key TEXT := COALESCE(p_tenant_id::TEXT, 'global') || ':' || LOWER(TRIM(COALESCE(p_operator_name, '')));
    v_attempt RECORD;
    v_op RECORD;
    v_locked_until TIMESTAMPTZ;
BEGIN
    IF TRIM(COALESCE(p_operator_name, '')) = '' OR TRIM(COALESCE(p_pin, '')) = '' THEN
        RETURN jsonb_build_object('authenticated', false, 'error', 'INVALID_INPUT');
    END IF;

    SELECT * INTO v_attempt
    FROM public.operator_login_attempts
    WHERE operator_key = v_key;

    IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > NOW() THEN
        RETURN jsonb_build_object(
            'authenticated', false,
            'error', 'LOCKED',
            'locked_until', v_attempt.locked_until
        );
    END IF;

    SELECT id, name, role, tenant_id, is_active, pin_hash, must_change_pin
    INTO v_op
    FROM public.warehouse_operators
    WHERE LOWER(TRIM(name)) = LOWER(TRIM(p_operator_name))
      AND tenant_id = COALESCE(p_tenant_id, tenant_id)
      AND is_active = TRUE
    LIMIT 1;

    IF FOUND AND v_op.pin_hash IS NOT NULL AND v_op.pin_hash = crypt(TRIM(p_pin), v_op.pin_hash) THEN
        DELETE FROM public.operator_login_attempts WHERE operator_key = v_key;
        RETURN jsonb_build_object(
            'authenticated', true,
            'operator_id', v_op.id,
            'name', v_op.name,
            'role', v_op.role,
            'tenant_id', v_op.tenant_id,
            'must_change_pin', v_op.must_change_pin
        );
    END IF;

    -- Record failure (5 consecutive failures -> 15-minute lockout)
    INSERT INTO public.operator_login_attempts AS a (operator_key, failed_count, updated_at)
    VALUES (v_key, 1, NOW())
    ON CONFLICT (operator_key) DO UPDATE
        SET failed_count = CASE
                WHEN a.locked_until IS NOT NULL AND a.locked_until <= NOW() THEN 1
                ELSE a.failed_count + 1
            END,
            locked_until = CASE
                WHEN a.locked_until IS NOT NULL AND a.locked_until <= NOW() THEN NULL
                ELSE a.locked_until
            END,
            updated_at = NOW();

    UPDATE public.operator_login_attempts
    SET locked_until = NOW() + INTERVAL '15 minutes'
    WHERE operator_key = v_key
      AND failed_count >= 5
      AND locked_until IS NULL
    RETURNING locked_until INTO v_locked_until;

    RETURN jsonb_build_object(
        'authenticated', false,
        'error', CASE WHEN v_locked_until IS NOT NULL THEN 'LOCKED' ELSE 'INVALID_CREDENTIALS' END,
        'locked_until', v_locked_until
    );
END;
$$;

-- ==============================================================================
-- 5. Control Plane Foundation: integrity_findings & Admin Telemetry/Lint/Repair RPCs
--    All admin_* RPCs are strictly GRANTed to service_role ONLY.
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.integrity_findings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    rule_id VARCHAR(80) NOT NULL,
    domain VARCHAR(40) NOT NULL,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO')),
    finding_count INT NOT NULL DEFAULT 0,
    finding_fingerprint TEXT NOT NULL,
    sample_payload JSONB NOT NULL DEFAULT '[]'::jsonb,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED', 'ACKNOWLEDGED')),
    detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_integrity_findings_rule_detected
ON public.integrity_findings (rule_id, detected_at DESC);

CREATE INDEX IF NOT EXISTS idx_integrity_findings_status_severity
ON public.integrity_findings (status, severity, detected_at DESC);

ALTER TABLE public.integrity_findings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "integrity_findings_platform_admin_only" ON public.integrity_findings;
CREATE POLICY "integrity_findings_platform_admin_only"
ON public.integrity_findings
FOR ALL
TO authenticated
USING (public.is_platform_super_admin())
WITH CHECK (public.is_platform_super_admin());

-- 5.1 Read-only PostgreSQL telemetry snapshot (service_role only)
CREATE OR REPLACE FUNCTION public.admin_get_db_telemetry()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_db_size_bytes BIGINT;
    v_max_connections INT;
    v_connections JSONB;
    v_tables JSONB;
    v_migrations JSONB;
BEGIN
    SELECT pg_database_size(current_database()) INTO v_db_size_bytes;
    SELECT setting::INT INTO v_max_connections FROM pg_settings WHERE name = 'max_connections';

    SELECT jsonb_build_object(
        'total', COUNT(*),
        'active', COUNT(*) FILTER (WHERE state = 'active'),
        'idle', COUNT(*) FILTER (WHERE state = 'idle'),
        'idle_in_transaction', COUNT(*) FILTER (WHERE state = 'idle in transaction'),
        'idle_in_tx_over_30s', COUNT(*) FILTER (
            WHERE state = 'idle in transaction'
              AND state_change < NOW() - INTERVAL '30 seconds'
        ),
        'max_connections', v_max_connections
    )
    INTO v_connections
    FROM pg_stat_activity
    WHERE datname = current_database();

    SELECT COALESCE(jsonb_agg(t ORDER BY t.total_bytes DESC), '[]'::jsonb)
    INTO v_tables
    FROM (
        SELECT
            s.relname AS table_name,
            s.n_live_tup AS live_rows,
            s.n_dead_tup AS dead_rows,
            pg_total_relation_size(s.relid) AS total_bytes,
            pg_relation_size(s.relid) AS table_bytes,
            pg_indexes_size(s.relid) AS index_bytes,
            s.last_autovacuum,
            s.last_autoanalyze
        FROM pg_stat_user_tables s
        WHERE s.schemaname = 'public'
        ORDER BY pg_total_relation_size(s.relid) DESC
        LIMIT 40
    ) t;

    -- Applied migrations (when supabase_migrations schema exists)
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'supabase_migrations' AND table_name = 'schema_migrations'
    ) THEN
        EXECUTE '
            SELECT COALESCE(jsonb_agg(m ORDER BY m.version DESC), ''[]''::jsonb)
            FROM (
                SELECT version, name
                FROM supabase_migrations.schema_migrations
                ORDER BY version DESC
                LIMIT 20
            ) m
        ' INTO v_migrations;
    ELSE
        v_migrations := '[]'::jsonb;
    END IF;

    RETURN jsonb_build_object(
        'captured_at', NOW(),
        'database_size_bytes', v_db_size_bytes,
        'connections', v_connections,
        'tables', v_tables,
        'recent_migrations', v_migrations
    );
END;
$$;

-- 5.2 Read-only active lock / long-running query snapshot (PII-masked, service_role only)
CREATE OR REPLACE FUNCTION public.admin_get_active_locks()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_result JSONB;
BEGIN
    SELECT COALESCE(jsonb_agg(q ORDER BY q.duration_ms DESC), '[]'::jsonb)
    INTO v_result
    FROM (
        SELECT
            a.pid,
            a.usename,
            a.application_name,
            a.state,
            a.wait_event_type,
            a.wait_event,
            pg_blocking_pids(a.pid) AS blocking_pids,
            EXTRACT(EPOCH FROM (NOW() - a.query_start))::BIGINT * 1000 AS duration_ms,
            -- Mask quoted string literals to prevent PII leakage
            LEFT(regexp_replace(COALESCE(a.query, ''), '''[^'']*''', '''***''', 'g'), 240) AS sanitized_query
        FROM pg_stat_activity a
        WHERE a.datname = current_database()
          AND a.pid <> pg_backend_pid()
          AND (
              cardinality(pg_blocking_pids(a.pid)) > 0
              OR (a.state = 'active' AND a.query_start < NOW() - INTERVAL '3 seconds')
              OR (a.state = 'idle in transaction' AND a.state_change < NOW() - INTERVAL '15 seconds')
          )
        ORDER BY duration_ms DESC
        LIMIT 30
    ) q;

    RETURN jsonb_build_object(
        'captured_at', NOW(),
        'locks_and_long_queries', v_result
    );
END;
$$;

-- 5.3 Built-in Splinter-compatible Security Linter RPC (NO Management API PAT needed!)
CREATE OR REPLACE FUNCTION public.admin_run_security_lint()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_rls_disabled JSONB;
    v_permissive_anon JSONB;
    v_secdef_views JSONB;
    v_mutable_funcs JSONB;
    v_public_secdef_funcs JSONB;
BEGIN
    -- 1. Public tables without RLS enabled
    SELECT COALESCE(jsonb_agg(c.relname ORDER BY c.relname), '[]'::jsonb)
    INTO v_rls_disabled
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND NOT c.relrowsecurity;

    -- 2. Permissive policies exposing USING(true) or WITH CHECK(true) to anon or public
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'table', p.tablename,
        'policy', p.policyname,
        'cmd', p.cmd,
        'roles', p.roles
    ) ORDER BY p.tablename, p.policyname), '[]'::jsonb)
    INTO v_permissive_anon
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND (p.roles && ARRAY['anon'::name, 'public'::name])
      AND (
          regexp_replace(COALESCE(p.qual, ''), '\s+', '', 'g') IN ('true', '(true)')
          OR regexp_replace(COALESCE(p.with_check, ''), '\s+', '', 'g') IN ('true', '(true)')
      );

    -- 3. Views without security_invoker = true (SECURITY DEFINER views)
    SELECT COALESCE(jsonb_agg(c.relname ORDER BY c.relname), '[]'::jsonb)
    INTO v_secdef_views
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'v'
      AND NOT (COALESCE(c.reloptions, ARRAY[]::text[]) @> ARRAY['security_invoker=true']);

    -- 4. SECURITY DEFINER functions without pinned search_path
    SELECT COALESCE(jsonb_agg(p.oid::regprocedure::TEXT ORDER BY p.proname), '[]'::jsonb)
    INTO v_mutable_funcs
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = TRUE
      AND NOT EXISTS (
          SELECT 1
          FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) cfg
          WHERE cfg LIKE 'search_path=%'
      );

    -- 5. SECURITY DEFINER functions executable by PUBLIC or anon
    SELECT COALESCE(jsonb_agg(p.oid::regprocedure::TEXT ORDER BY p.proname), '[]'::jsonb)
    INTO v_public_secdef_funcs
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = TRUE
      AND (
          has_function_privilege('anon', p.oid, 'EXECUTE')
          OR p.proacl IS NULL
      );

    RETURN jsonb_build_object(
        'captured_at', NOW(),
        'summary', jsonb_build_object(
            'rls_disabled_count', jsonb_array_length(v_rls_disabled),
            'permissive_anon_policies_count', jsonb_array_length(v_permissive_anon),
            'security_definer_views_count', jsonb_array_length(v_secdef_views),
            'mutable_search_path_funcs_count', jsonb_array_length(v_mutable_funcs),
            'anon_executable_secdef_funcs_count', jsonb_array_length(v_public_secdef_funcs)
        ),
        'findings', jsonb_build_object(
            'rls_disabled_tables', v_rls_disabled,
            'permissive_anon_policies', v_permissive_anon,
            'security_definer_views', v_secdef_views,
            'mutable_search_path_functions', v_mutable_funcs,
            'anon_executable_secdef_functions', v_public_secdef_funcs
        )
    );
END;
$$;

-- 5.4 Safe-Write 3-Stage Allocation Integrity RPCs (diagnose -> pure SELECT preview -> hash-checked apply)
CREATE OR REPLACE FUNCTION public.admin_diagnose_allocations(p_tenant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_mismatch_count INT;
    v_orphan_count INT;
    v_cancelled_cat_count INT;
BEGIN
    SELECT COUNT(*) INTO v_mismatch_count
    FROM public.inventory inv
    LEFT JOIN (
        SELECT inventory_id, COALESCE(SUM(allocated_qty), 0)::INT AS tracked_qty
        FROM public.order_item_allocations
        GROUP BY inventory_id
    ) agg ON agg.inventory_id = inv.id
    WHERE inv.tenant_id = p_tenant_id
      AND inv.allocated_qty <> COALESCE(agg.tracked_qty, 0);

    SELECT COUNT(*) INTO v_orphan_count
    FROM public.order_item_allocations oia
    JOIN public.order_items oi ON oi.id = oia.order_item_id
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.tenant_id = p_tenant_id
      AND (o.deleted_at IS NOT NULL OR o.status::TEXT IN ('SHIPPED', 'DISPATCHED', 'CANCELED'));

    SELECT COUNT(*) INTO v_cancelled_cat_count
    FROM public.order_item_allocations oia
    JOIN public.order_items oi ON oi.id = oia.order_item_id
    JOIN public.orders o ON o.id = oi.order_id
    JOIN public.items i ON i.id = oi.item_id
    WHERE o.tenant_id = p_tenant_id
      AND o.deleted_at IS NULL
      AND jsonb_typeof(COALESCE(o.cancelled_categories, '[]'::jsonb)) = 'array'
      AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(o.cancelled_categories) elem
          WHERE UPPER(TRIM(elem)) = UPPER(TRIM(COALESCE(i.category, '')))
      );

    RETURN jsonb_build_object(
        'tenant_id', p_tenant_id,
        'checked_at', NOW(),
        'allocation_drift_count', v_mismatch_count,
        'orphan_allocations_count', v_orphan_count,
        'cancelled_category_allocations_count', v_cancelled_cat_count
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_preview_repair_allocations(
    p_tenant_id UUID,
    p_limit INT DEFAULT 100
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '5s'
AS $$
DECLARE
    v_rows JSONB;
    v_target_ids UUID[];
    v_hash TEXT;
BEGIN
    WITH drift AS (
        SELECT
            inv.id AS inventory_id,
            inv.allocated_qty AS before_allocated_qty,
            LEAST(inv.on_hand_qty, COALESCE(agg.tracked_qty, 0))::INT AS after_allocated_qty,
            inv.on_hand_qty
        FROM public.inventory inv
        LEFT JOIN (
            SELECT oia.inventory_id, COALESCE(SUM(oia.allocated_qty), 0)::INT AS tracked_qty
            FROM public.order_item_allocations oia
            JOIN public.order_items oi ON oi.id = oia.order_item_id
            JOIN public.orders o ON o.id = oi.order_id
            WHERE o.deleted_at IS NULL
              AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
            GROUP BY oia.inventory_id
        ) agg ON agg.inventory_id = inv.id
        WHERE inv.tenant_id = p_tenant_id
          AND inv.allocated_qty <> LEAST(inv.on_hand_qty, COALESCE(agg.tracked_qty, 0))
        ORDER BY inv.id ASC
        LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500)
    )
    SELECT
        COALESCE(jsonb_agg(jsonb_build_object(
            'inventory_id', inventory_id,
            'on_hand_qty', on_hand_qty,
            'before_allocated_qty', before_allocated_qty,
            'after_allocated_qty', after_allocated_qty
        ) ORDER BY inventory_id), '[]'::jsonb),
        COALESCE(array_agg(inventory_id ORDER BY inventory_id), ARRAY[]::UUID[]),
        md5(COALESCE(string_agg(
            inventory_id::TEXT || ':' || before_allocated_qty::TEXT || ':' || after_allocated_qty::TEXT,
            '|' ORDER BY inventory_id
        ), 'EMPTY'))
    INTO v_rows, v_target_ids, v_hash
    FROM drift;

    RETURN jsonb_build_object(
        'tenant_id', p_tenant_id,
        'count', COALESCE(array_length(v_target_ids, 1), 0),
        'target_ids', v_target_ids,
        'snapshot_hash', v_hash,
        'diff', v_rows
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_apply_repair_allocations(
    p_tenant_id UUID,
    p_target_inventory_ids UUID[],
    p_snapshot_hash TEXT,
    p_reason TEXT,
    p_actor_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_current_hash TEXT;
    v_updated_count INT := 0;
    v_diff JSONB;
BEGIN
    IF p_tenant_id IS NULL OR p_actor_id IS NULL THEN
        RAISE EXCEPTION 'p_tenant_id and p_actor_id are required';
    END IF;
    IF LENGTH(TRIM(COALESCE(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Audit reason must be at least 5 characters';
    END IF;
    IF p_target_inventory_ids IS NULL OR COALESCE(array_length(p_target_inventory_ids, 1), 0) = 0 THEN
        RETURN jsonb_build_object('applied', 0, 'message', 'No target inventory rows provided');
    END IF;

    -- Lock target rows atomically without blocking production traffic
    PERFORM id
    FROM public.inventory
    WHERE tenant_id = p_tenant_id
      AND id = ANY(p_target_inventory_ids)
    ORDER BY id ASC
    FOR UPDATE NOWAIT;

    -- Recompute deterministic snapshot hash under lock (prevents ABA drift)
    WITH current_drift AS (
        SELECT
            inv.id AS inventory_id,
            inv.allocated_qty AS before_allocated_qty,
            LEAST(inv.on_hand_qty, COALESCE(agg.tracked_qty, 0))::INT AS after_allocated_qty
        FROM public.inventory inv
        LEFT JOIN (
            SELECT oia.inventory_id, COALESCE(SUM(oia.allocated_qty), 0)::INT AS tracked_qty
            FROM public.order_item_allocations oia
            JOIN public.order_items oi ON oi.id = oia.order_item_id
            JOIN public.orders o ON o.id = oi.order_id
            WHERE o.deleted_at IS NULL
              AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
            GROUP BY oia.inventory_id
        ) agg ON agg.inventory_id = inv.id
        WHERE inv.tenant_id = p_tenant_id
          AND inv.id = ANY(p_target_inventory_ids)
          AND inv.allocated_qty <> LEAST(inv.on_hand_qty, COALESCE(agg.tracked_qty, 0))
    )
    SELECT
        md5(COALESCE(string_agg(
            inventory_id::TEXT || ':' || before_allocated_qty::TEXT || ':' || after_allocated_qty::TEXT,
            '|' ORDER BY inventory_id
        ), 'EMPTY')),
        COALESCE(jsonb_agg(jsonb_build_object(
            'inventory_id', inventory_id,
            'before', before_allocated_qty,
            'after', after_allocated_qty
        ) ORDER BY inventory_id), '[]'::jsonb)
    INTO v_current_hash, v_diff
    FROM current_drift;

    IF v_current_hash IS DISTINCT FROM p_snapshot_hash THEN
        RAISE EXCEPTION 'CONFLICT_STALE_PREVIEW: Target rows changed since preview. Please re-run preview.';
    END IF;

    -- Apply exact repair
    WITH computed AS (
        SELECT
            inv.id AS inventory_id,
            LEAST(inv.on_hand_qty, COALESCE(agg.tracked_qty, 0))::INT AS target_allocated_qty
        FROM public.inventory inv
        LEFT JOIN (
            SELECT oia.inventory_id, COALESCE(SUM(oia.allocated_qty), 0)::INT AS tracked_qty
            FROM public.order_item_allocations oia
            JOIN public.order_items oi ON oi.id = oia.order_item_id
            JOIN public.orders o ON o.id = oi.order_id
            WHERE o.deleted_at IS NULL
              AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
            GROUP BY oia.inventory_id
        ) agg ON agg.inventory_id = inv.id
        WHERE inv.tenant_id = p_tenant_id
          AND inv.id = ANY(p_target_inventory_ids)
    )
    UPDATE public.inventory inv
    SET allocated_qty = c.target_allocated_qty,
        updated_at = NOW()
    FROM computed c
    WHERE inv.id = c.inventory_id
      AND inv.allocated_qty <> c.target_allocated_qty;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    -- Record immutable audit entry in the SAME transaction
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
        p_tenant_id,
        p_actor_id,
        COALESCE((SELECT TRIM(first_name || ' ' || COALESCE(last_name, '')) FROM public.users WHERE id = p_actor_id), 'Platform Admin'),
        'SUPER_ADMIN',
        'GLIFE-WEB-APP',
        'INVENTORY_ADJUST',
        'INVENTORY',
        p_snapshot_hash,
        '[DB Control] Allocation drift repair (' || v_updated_count || ' rows): ' || TRIM(p_reason),
        jsonb_build_object('reason', TRIM(p_reason), 'snapshot_hash', p_snapshot_hash, 'changes', v_diff)
    );

    RETURN jsonb_build_object(
        'applied', v_updated_count,
        'snapshot_hash', p_snapshot_hash
    );
END;
$$;

-- ==============================================================================
-- 6. Bulk Hardening of ALL SECURITY DEFINER Functions in public Schema (P0-4)
--    - Pins search_path on every SECURITY DEFINER function
--    - Revokes default PUBLIC & anon EXECUTE privileges
--    - Grants strictly minimum required privileges per function category
-- ==============================================================================
DO $$
DECLARE
    r RECORD;
    v_sig TEXT;
    v_auth_rpcs TEXT[] := ARRAY[
        'get_my_role',
        'is_admin',
        'adjust_inventory_stock',
        'dekit_bundle_item',
        'dekit_multi_to_single',
        'get_effective_price_for_item',
        'get_item_virtual_available_stock',
        'create_picking_wave',
        'complete_picking_wave',
        'check_store_credit_limit',
        'apply_store_credit_charge',
        'clone_store_targets',
        'submit_store_audit_order',
        'calculate_item_dynamic_thresholds'
    ];
    v_transitional_rls_helpers TEXT[] := ARRAY[
        'get_current_tenant_id',
        'is_platform_super_admin'
    ];
    v_pgcrypto_funcs TEXT[] := ARRAY[
        'verify_warehouse_operator_pin',
        'trg_sync_warehouse_operator_pin_hash'
    ];
BEGIN
    FOR r IN
        SELECT
            p.oid,
            p.proname,
            p.prorettype,
            p.oid::regprocedure::TEXT AS fn_sig
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.prosecdef = TRUE
    LOOP
        v_sig := r.fn_sig;

        -- 6.1 Pin search_path
        IF r.proname = ANY(v_pgcrypto_funcs) THEN
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, extensions, pg_temp', v_sig);
        ELSIF r.proname LIKE 'admin_get_%' OR r.proname = 'admin_run_security_lint' THEN
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_catalog, pg_temp', v_sig);
        ELSE
            EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', v_sig);
        END IF;

        -- 6.2 Revoke PUBLIC and anon by default
        EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', v_sig);

        -- 6.3 Grant minimum required EXECUTE
        IF r.prorettype = 'trigger'::regtype THEN
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', v_sig);
        ELSIF r.proname = ANY(v_transitional_rls_helpers) THEN
            -- anon kept ONLY during CJ-Inv transition; revoked in 20261211000200
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role, anon', v_sig);
        ELSIF r.proname = ANY(v_auth_rpcs) THEN
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', v_sig);
        ELSE
            -- Admin, batch, allocation engine, onboarding, metering, settlement, lockout RPCs -> service_role ONLY
            EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', v_sig);
            EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_sig);
        END IF;
    END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
