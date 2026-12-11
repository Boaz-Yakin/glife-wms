-- ==============================================================================
-- Phase 0 (Part 2 - STAGED FOR CUTOVER):
-- Strict anon Lockdown, Fail-Closed get_current_tenant_id(), and security_invoker Views
-- Target: WMS Shared Supabase PostgreSQL
-- Ref: docs/web-app/03_TRD.md Section 9.2
--
-- PRE-PUSH CHECKLIST (DO NOT MOVE TO supabase/migrations/ UNTIL ALL 3 PASS):
--   [ ] 1. WMS-G (CJ-Inv) PalletService / OperatorService switched from createClient() (anon)
--          to createAdminClient() (service_role) + verify_warehouse_operator_pin() RPC.
--   [ ] 2. G-MANAGER production env confirmed to have SUPABASE_SERVICE_ROLE_KEY set
--          (no silent fallback to ANON_KEY).
--   [ ] 3. Every active authenticated user in public.users has non-null tenant_id
--          (or SUPER_ADMIN role).
--
-- How to activate after checklist passes:
--   Move this file into supabase/migrations/ and run `supabase db push`.
-- ==============================================================================

-- 1. Make get_current_tenant_id() strictly fail-closed (returns NULL for anon)
CREATE OR REPLACE FUNCTION public.get_current_tenant_id()
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_id UUID;
BEGIN
    -- Explicit transaction-local setting or app_metadata JWT claim
    v_id := COALESCE(
        NULLIF(current_setting('app.current_tenant_id', true), '')::UUID,
        NULLIF(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::UUID,
        NULLIF(auth.jwt() ->> 'tenant_id', '')::UUID
    );

    IF v_id IS NULL AND auth.uid() IS NOT NULL THEN
        SELECT u.tenant_id
        INTO v_id
        FROM public.users u
        WHERE u.id = auth.uid()
          AND u.status = 'ACTIVE'
        LIMIT 1;
    END IF;

    -- Fail-closed: unauthenticated (anon) requests receive NULL and match zero tenant rows
    RETURN v_id;
EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.get_current_tenant_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_current_tenant_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_platform_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_super_admin() TO authenticated, service_role;

-- 2. Enforce TO authenticated on all 10 Core + 5 Store-Inv tenant tables (revokes anon)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN SELECT unnest(ARRAY[
        'clients',
        'items',
        'inventory',
        'locations',
        'orders',
        'order_items',
        'stores',
        'partners',
        'item_conversions',
        'inventory_adjustments',
        'store_item_targets',
        'store_target_logs',
        'inventory_audits',
        'inventory_audit_items',
        'store_credits'
    ])
    LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            EXECUTE format('DROP POLICY IF EXISTS "tenant_isolation_policy" ON public.%I', tbl);
            EXECUTE format(
                'CREATE POLICY "tenant_isolation_policy" ON public.%I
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
            EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
            EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
        END IF;
    END LOOP;
END $$;

-- 3. Lock down WMS-G (CJ-Inv) tables: pallets, pallet_histories, warehouse_operators
DROP POLICY IF EXISTS "Allow all for authenticated/anon on pallets" ON public.pallets;
CREATE POLICY "pallets_tenant_isolation"
ON public.pallets
FOR ALL
TO authenticated
USING (
    public.is_platform_super_admin()
    OR tenant_id = public.get_current_tenant_id()
)
WITH CHECK (
    public.is_platform_super_admin()
    OR tenant_id = public.get_current_tenant_id()
);

DROP POLICY IF EXISTS "Allow all for authenticated/anon on pallet_histories" ON public.pallet_histories;
CREATE POLICY "pallet_histories_tenant_select"
ON public.pallet_histories
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR EXISTS (
        SELECT 1 FROM public.pallets p
        WHERE p.id = pallet_histories.pallet_id
          AND p.tenant_id = public.get_current_tenant_id()
    )
);

CREATE POLICY "pallet_histories_tenant_insert"
ON public.pallet_histories
FOR INSERT
TO authenticated
WITH CHECK (
    public.is_platform_super_admin()
    OR EXISTS (
        SELECT 1 FROM public.pallets p
        WHERE p.id = pallet_histories.pallet_id
          AND p.tenant_id = public.get_current_tenant_id()
    )
);

DROP POLICY IF EXISTS "Allow select operators" ON public.warehouse_operators;
DROP POLICY IF EXISTS "Allow insert operators" ON public.warehouse_operators;
DROP POLICY IF EXISTS "Allow update operators" ON public.warehouse_operators;

CREATE POLICY "warehouse_operators_admin_manage"
ON public.warehouse_operators
FOR ALL
TO authenticated
USING (
    public.is_platform_super_admin()
    OR (
        tenant_id = public.get_current_tenant_id()
        AND EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid()
              AND u.role::text IN ('ADMIN', 'SUPER_ADMIN', 'SUPERVISOR')
              AND u.status = 'ACTIVE'
        )
    )
)
WITH CHECK (
    public.is_platform_super_admin()
    OR (
        tenant_id = public.get_current_tenant_id()
        AND EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid()
              AND u.role::text IN ('ADMIN', 'SUPER_ADMIN')
              AND u.status = 'ACTIVE'
        )
    )
);

-- Scrub legacy plaintext pin_code after CJ-Inv switches to verify_warehouse_operator_pin()
-- and clear NEW.pin_code automatically after hashing so plaintext PINs are never persisted again
CREATE OR REPLACE FUNCTION public.trg_sync_warehouse_operator_pin_hash()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
    IF NEW.pin_code IS NOT NULL AND NEW.pin_code <> '' THEN
        NEW.pin_hash := crypt(NEW.pin_code, gen_salt('bf', 10));
        IF NEW.pin_code = '0000' THEN
            NEW.must_change_pin := TRUE;
        END IF;
        NEW.pin_code := NULL;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

ALTER TABLE public.warehouse_operators ALTER COLUMN pin_code DROP NOT NULL;
UPDATE public.warehouse_operators SET pin_code = NULL WHERE pin_hash IS NOT NULL;

-- 4. Restrict tenants & tenant_settings from anon business info exposure
DROP POLICY IF EXISTS "Allow read tenants" ON public.tenants;
CREATE POLICY "Allow authenticated read own tenant"
ON public.tenants
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR id = public.get_current_tenant_id()
);

DROP POLICY IF EXISTS "Allow read tenant_settings" ON public.tenant_settings;
CREATE POLICY "Allow authenticated read own tenant_settings"
ON public.tenant_settings
FOR SELECT
TO authenticated
USING (
    public.is_platform_super_admin()
    OR tenant_id = public.get_current_tenant_id()
);

-- 5. Fix SECURITY DEFINER views -> security_invoker = true (P0-4)
ALTER VIEW public.v_warehouse_summary SET (security_invoker = true);
ALTER VIEW public.items_with_pricing SET (security_invoker = true);

REVOKE SELECT ON public.items_with_pricing FROM anon;
REVOKE SELECT ON public.v_warehouse_summary FROM anon;
GRANT SELECT ON public.items_with_pricing TO authenticated, service_role;
GRANT SELECT ON public.v_warehouse_summary TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
