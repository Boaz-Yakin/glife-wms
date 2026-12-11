-- ==============================================================================
-- Phase 2: Cross-App Data Integrity Engine & Safe-Write 3-Stage Repair RPCs
-- Target: WMS Shared Supabase PostgreSQL
-- Migration Date: 2026-12-11
-- Ref: docs/web-app/03_TRD.md Section 11
--
-- All RPCs in this migration are SECURITY DEFINER + pinned search_path
-- and strictly GRANTed to service_role ONLY.
-- ==============================================================================

-- 1. Full 11-Rule Cross-App Integrity Scanner (optionally persists snapshots into integrity_findings)
CREATE OR REPLACE FUNCTION public.admin_run_integrity_scan(
    p_tenant_id UUID,
    p_persist_findings BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
SET statement_timeout = '10s'
AS $$
DECLARE
    v_results JSONB := '[]'::jsonb;
    v_count INT;
    v_samples JSONB;
    v_fp TEXT;
    v_rule RECORD;
    v_reserved_slots TEXT[] := ARRAY[
        '1-R-01-FLOOR', '1-R-01-A', '1-R-01-B', '1-R-01-C',
        '1-R-02-FLOOR', '1-R-02-A', '1-R-02-B', '1-R-02-C',
        '2-L-01-FLOOR', '2-L-01-A', '2-L-01-B', '2-L-01-C',
        '2-L-02-FLOOR', '2-L-02-A', '2-L-02-B', '2-L-02-C',
        '2-R-01-FLOOR', '2-R-01-A', '2-R-01-B', '2-R-01-C',
        '2-R-02-FLOOR', '2-R-02-A', '2-R-02-B', '2-R-02-C'
    ];
BEGIN
    IF p_tenant_id IS NULL THEN
        RAISE EXCEPTION 'p_tenant_id is required';
    END IF;

    -- Rule 1: ALLOC_DRIFT (ORDERAPP <-> WMS)
    WITH rows_q AS (
        SELECT
            inv.id AS inventory_id,
            i.sku,
            l.code AS location_code,
            inv.on_hand_qty,
            inv.allocated_qty AS current_allocated_qty,
            COALESCE(agg.tracked_qty, 0)::INT AS tracked_allocated_qty
        FROM public.inventory inv
        LEFT JOIN public.items i ON i.id = inv.item_id
        LEFT JOIN public.locations l ON l.id = inv.location_id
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
        ORDER BY inv.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(inventory_id::TEXT || ':' || current_allocated_qty::TEXT || ':' || tracked_allocated_qty::TEXT, '|' ORDER BY inventory_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'ALLOC_DRIFT',
        'domain', 'ORDERAPP ↔ WMS',
        'title', '재고 할당 수량 드리프트 (inventory.allocated_qty ≠ 추적 합계)',
        'severity', 'CRITICAL',
        'repairable', true,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 2: ORPHAN_ALLOCATIONS (ORDERAPP / G-MANAGER <-> WMS)
    WITH rows_q AS (
        SELECT
            oia.id AS allocation_id,
            o.order_no,
            o.status::TEXT AS order_status,
            o.deleted_at,
            i.sku,
            oia.allocated_qty
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        LEFT JOIN public.items i ON i.id = oi.item_id
        WHERE o.tenant_id = p_tenant_id
          AND (o.deleted_at IS NOT NULL OR o.status::TEXT IN ('SHIPPED', 'DISPATCHED', 'CANCELED'))
        ORDER BY oia.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'ORPHAN_ALLOCATIONS',
        'domain', 'ORDERAPP / G-MANAGER ↔ WMS',
        'title', '종료·취소·휴지통 주문의 고아 재고 할당 잔존',
        'severity', 'CRITICAL',
        'repairable', true,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 3: CANCELLED_CATEGORY_ALLOCATIONS (G-MANAGER <-> WMS)
    WITH rows_q AS (
        SELECT
            oia.id AS allocation_id,
            o.order_no,
            i.sku,
            i.category,
            oia.allocated_qty,
            o.cancelled_categories
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        JOIN public.items i ON i.id = oi.item_id
        WHERE o.tenant_id = p_tenant_id
          AND o.deleted_at IS NULL
          AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
          AND jsonb_typeof(COALESCE(o.cancelled_categories, '[]'::jsonb)) = 'array'
          AND EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(o.cancelled_categories) elem
              WHERE UPPER(TRIM(elem)) = UPPER(TRIM(COALESCE(i.category, '')))
          )
        ORDER BY oia.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'CANCELLED_CATEGORY_ALLOCATIONS',
        'domain', 'G-MANAGER ↔ WMS',
        'title', '부분 취소(cancelled_categories) 품목의 미해제 재고 할당',
        'severity', 'HIGH',
        'repairable', true,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 4: INVOICE_METADATA_MISSING (G-MANAGER <-> WMS)
    WITH rows_q AS (
        SELECT
            o.id AS order_id,
            o.order_no,
            o.status::TEXT AS status,
            o.invoice_number,
            o.category_invoices,
            o.invoice_date
        FROM public.orders o
        WHERE o.tenant_id = p_tenant_id
          AND o.deleted_at IS NULL
          AND o.status::TEXT IN ('INVOICED', 'SHIPPED')
          AND (
              (
                  NULLIF(TRIM(COALESCE(o.invoice_number, '')), '') IS NULL
                  AND (o.category_invoices IS NULL OR o.category_invoices = '{}'::jsonb)
              )
              OR o.invoice_date IS NULL
          )
        ORDER BY o.created_at DESC
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(order_id::TEXT, '|' ORDER BY order_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'INVOICE_METADATA_MISSING',
        'domain', 'G-MANAGER ↔ WMS',
        'title', 'INVOICED/SHIPPED 주문의 인보이스 번호 또는 발행일 누락',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 5: INVOICE_NUMBER_DUPLICATE (G-MANAGER <-> WMS, checks BOTH invoice_number & category_invoices JSONB)
    WITH all_invoices AS (
        SELECT o.id AS order_id, o.order_no, 'HEADER'::TEXT AS source_col, UPPER(TRIM(o.invoice_number)) AS inv_no
        FROM public.orders o
        WHERE o.tenant_id = p_tenant_id
          AND o.deleted_at IS NULL
          AND NULLIF(TRIM(COALESCE(o.invoice_number, '')), '') IS NOT NULL
        UNION ALL
        SELECT o.id AS order_id, o.order_no, ('CATEGORY:' || kv.key) AS source_col, UPPER(TRIM(kv.value)) AS inv_no
        FROM public.orders o
        CROSS JOIN LATERAL jsonb_each_text(
            CASE WHEN jsonb_typeof(o.category_invoices) = 'object' THEN o.category_invoices ELSE '{}'::jsonb END
        ) kv
        WHERE o.tenant_id = p_tenant_id
          AND o.deleted_at IS NULL
          AND NULLIF(TRIM(COALESCE(kv.value, '')), '') IS NOT NULL
    ),
    dedup_per_order AS (
        SELECT DISTINCT order_id, order_no, inv_no
        FROM all_invoices
    ),
    rows_q AS (
        SELECT
            inv_no,
            COUNT(*) AS duplicate_orders_count,
            array_agg(order_no ORDER BY order_no) AS order_nos
        FROM dedup_per_order
        GROUP BY inv_no
        HAVING COUNT(*) > 1
        ORDER BY inv_no
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(inv_no || ':' || duplicate_orders_count::TEXT, '|' ORDER BY inv_no), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'INVOICE_NUMBER_DUPLICATE',
        'domain', 'G-MANAGER ↔ WMS',
        'title', '인보이스 번호 중복 채번 (헤더 및 category_invoices JSONB 포함)',
        'severity', 'CRITICAL',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 6: RESERVED_SLOT_OCCUPIED (WMS-G <-> WMS)
    WITH rows_q AS (
        SELECT
            p.id AS pallet_id,
            l.code AS location_code,
            p.batch_no,
            p.pallet_no,
            p.operator_name
        FROM public.pallets p
        JOIN public.locations l ON l.id = p.location_id
        WHERE p.tenant_id = p_tenant_id
          AND p.status = 'STORED'
          AND l.code = ANY(v_reserved_slots)
        ORDER BY l.code, p.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(pallet_id::TEXT, '|' ORDER BY pallet_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'RESERVED_SLOT_OCCUPIED',
        'domain', 'WMS-G ↔ WMS',
        'title', '전용 예약 24슬롯(1R-01~02, 2L/2R-01~02) 내 STORED 팔렛 침범',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 7: DOUBLE_STACK_UPPER_LEVEL (WMS-G <-> WMS)
    WITH rows_q AS (
        SELECT
            p.id AS pallet_id,
            l.code AS location_code,
            p.batch_no,
            p.pallet_no,
            p.stack_count
        FROM public.pallets p
        JOIN public.locations l ON l.id = p.location_id
        WHERE p.tenant_id = p_tenant_id
          AND p.status = 'STORED'
          AND COALESCE(p.stack_count, 1) >= 2
          AND l.code ~ '-(B|C)$'
        ORDER BY l.code, p.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(pallet_id::TEXT || ':' || stack_count::TEXT, '|' ORDER BY pallet_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'DOUBLE_STACK_UPPER_LEVEL',
        'domain', 'WMS-G ↔ WMS',
        'title', '2단 적재 불가 상단 랙(B/C단) Double Stack 적치 감지',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 8: PALLET_TENANT_LOCATION_MISMATCH (WMS-G <-> WMS)
    WITH rows_q AS (
        SELECT
            p.id AS pallet_id,
            p.batch_no,
            p.pallet_no,
            p.tenant_id AS pallet_tenant_id,
            l.code AS location_code,
            l.tenant_id AS location_tenant_id
        FROM public.pallets p
        JOIN public.locations l ON l.id = p.location_id
        WHERE p.tenant_id = p_tenant_id
          AND l.tenant_id IS DISTINCT FROM p.tenant_id
        ORDER BY p.id
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(pallet_id::TEXT, '|' ORDER BY pallet_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'PALLET_TENANT_LOCATION_MISMATCH',
        'domain', 'WMS-G ↔ WMS',
        'title', '팔렛-로케이션 간 테넌트 ID 불일치',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 9: STORE_INV_AUDIT_ORDER_ORPHAN (STORE-INV <-> WMS)
    WITH rows_q AS (
        SELECT
            a.id AS audit_id,
            a.store_id,
            a.submitted_at,
            a.order_id,
            o.deleted_at AS linked_order_deleted_at
        FROM public.inventory_audits a
        LEFT JOIN public.orders o ON o.id = a.order_id
        WHERE a.tenant_id = p_tenant_id
          AND a.status = 'submitted'
          AND (a.order_id IS NULL OR o.id IS NULL OR o.deleted_at IS NOT NULL)
        ORDER BY a.submitted_at DESC NULLS LAST
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM rows_q LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(audit_id::TEXT, '|' ORDER BY audit_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM rows_q;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'STORE_INV_AUDIT_ORDER_ORPHAN',
        'domain', 'STORE-INV ↔ WMS',
        'title', '제출 완료 매장 실사(submitted)의 주문 연결 누락·삭제',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 10: DISPATCH_CONFLICTS (GLIFE-DISPATCH)
    WITH dup_pairs AS (
        SELECT
            l1.id AS load_id,
            l1.load_code,
            l1.dispatch_date,
            CASE
                WHEN l1.vehicle_id = l2.vehicle_id AND l1.driver_id = l2.driver_id THEN 'TRUCK_AND_DRIVER_DUPLICATE'
                WHEN l1.vehicle_id = l2.vehicle_id THEN 'TRUCK_DUPLICATE'
                ELSE 'DRIVER_DUPLICATE'
            END AS conflict_type,
            l2.load_code AS conflicting_load_code
        FROM public.dispatch_loads l1
        JOIN public.dispatch_loads l2
          ON l1.tenant_id = l2.tenant_id
         AND l1.dispatch_date = l2.dispatch_date
         AND l1.id < l2.id
         AND (l1.vehicle_id = l2.vehicle_id OR l1.driver_id = l2.driver_id)
        WHERE l1.tenant_id = p_tenant_id
          AND l1.status <> 'CANCELLED'
          AND l2.status <> 'CANCELLED'
          AND (l1.conflict_overridden = FALSE AND l2.conflict_overridden = FALSE)
        UNION ALL
        SELECT
            l.id AS load_id,
            l.load_code,
            l.dispatch_date,
            'INACTIVE_VEHICLE_OR_DRIVER' AS conflict_type,
            NULL::VARCHAR AS conflicting_load_code
        FROM public.dispatch_loads l
        JOIN public.dispatch_vehicles v ON v.id = l.vehicle_id
        JOIN public.dispatch_drivers d ON d.id = l.driver_id
        WHERE l.tenant_id = p_tenant_id
          AND l.status <> 'CANCELLED'
          AND (v.is_active = FALSE OR d.is_active = FALSE)
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM dup_pairs LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(load_id::TEXT || ':' || conflict_type, '|' ORDER BY load_id, conflict_type), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM dup_pairs;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'DISPATCH_CONFLICTS',
        'domain', 'GLIFE-DISPATCH',
        'title', '미승인 동일일자 트럭·기사 중복 배정 또는 비활성 마스터 참조',
        'severity', 'HIGH',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Rule 11: DISPATCH_PENDING_REVIEWS (GLIFE-DISPATCH)
    WITH backlog AS (
        SELECT
            'MASTER_REVIEW'::TEXT AS backlog_type,
            r.id AS ref_id,
            (r.entity_type::TEXT || ': ' || r.candidate_name) AS label,
            r.detected_at AS since_at
        FROM public.dispatch_master_reviews r
        WHERE r.tenant_id = p_tenant_id
          AND r.status = 'PENDING'
        UNION ALL
        SELECT
            ('LOAD_' || l.status::TEXT) AS backlog_type,
            l.id AS ref_id,
            (l.load_code || ' (' || l.route || ')') AS label,
            l.updated_at AS since_at
        FROM public.dispatch_loads l
        WHERE l.tenant_id = p_tenant_id
          AND (
              l.status = 'REVIEW_REQUIRED'
              OR (l.status = 'AWAITING_REPLY' AND l.updated_at < NOW() - INTERVAL '24 hours')
          )
    )
    SELECT
        COUNT(*),
        COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM backlog ORDER BY since_at ASC LIMIT 15) s), '[]'::jsonb),
        md5(COALESCE(string_agg(ref_id::TEXT || ':' || backlog_type, '|' ORDER BY ref_id), 'OK'))
    INTO v_count, v_samples, v_fp
    FROM backlog;

    v_results := v_results || jsonb_build_array(jsonb_build_object(
        'rule_id', 'DISPATCH_PENDING_REVIEWS',
        'domain', 'GLIFE-DISPATCH',
        'title', 'TLJ 마스터 승인 대기(PENDING) 및 배차 응답 지연(>24h)/검토 필요',
        'severity', 'MEDIUM',
        'repairable', false,
        'count', v_count,
        'fingerprint', v_fp,
        'samples', v_samples
    ));

    -- Optionally persist snapshot history into integrity_findings (auto-resolves cleared rules)
    IF p_persist_findings THEN
        FOR v_rule IN
            SELECT
                elem->>'rule_id' AS rule_id,
                elem->>'domain' AS domain,
                elem->>'severity' AS severity,
                (elem->>'count')::INT AS finding_count,
                elem->>'fingerprint' AS fingerprint,
                elem->'samples' AS samples
            FROM jsonb_array_elements(v_results) elem
        LOOP
            IF v_rule.finding_count = 0 THEN
                UPDATE public.integrity_findings
                SET status = 'RESOLVED',
                    resolved_at = NOW()
                WHERE tenant_id = p_tenant_id
                  AND rule_id = v_rule.rule_id
                  AND status = 'OPEN';
            ELSE
                IF NOT EXISTS (
                    SELECT 1
                    FROM public.integrity_findings f
                    WHERE f.tenant_id = p_tenant_id
                      AND f.rule_id = v_rule.rule_id
                      AND f.status = 'OPEN'
                      AND f.finding_fingerprint = v_rule.fingerprint
                ) THEN
                    -- Supersede stale open findings with different fingerprints
                    UPDATE public.integrity_findings
                    SET status = 'RESOLVED',
                        resolved_at = NOW()
                    WHERE tenant_id = p_tenant_id
                      AND rule_id = v_rule.rule_id
                      AND status = 'OPEN';

                    INSERT INTO public.integrity_findings (
                        tenant_id, rule_id, domain, severity, finding_count, finding_fingerprint, sample_payload, status
                    ) VALUES (
                        p_tenant_id, v_rule.rule_id, v_rule.domain, v_rule.severity,
                        v_rule.finding_count, v_rule.fingerprint, v_rule.samples, 'OPEN'
                    );
                END IF;
            END IF;
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'tenant_id', p_tenant_id,
        'scanned_at', NOW(),
        'persisted', p_persist_findings,
        'rules', v_results
    );
END;
$$;

-- ==============================================================================
-- 2. Safe-Write Repair #2: Release Orphan Allocations (Preview -> Apply)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.admin_preview_release_orphan_allocations(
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
    WITH targets AS (
        SELECT
            oia.id AS allocation_id,
            oia.inventory_id,
            o.order_no,
            o.status::TEXT AS order_status,
            o.deleted_at,
            i.sku,
            oia.allocated_qty
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        LEFT JOIN public.items i ON i.id = oi.item_id
        WHERE o.tenant_id = p_tenant_id
          AND (o.deleted_at IS NOT NULL OR o.status::TEXT IN ('SHIPPED', 'DISPATCHED', 'CANCELED'))
        ORDER BY oia.id ASC
        LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500)
    )
    SELECT
        COALESCE(jsonb_agg(jsonb_build_object(
            'allocation_id', allocation_id,
            'inventory_id', inventory_id,
            'order_no', order_no,
            'order_status', order_status,
            'deleted_at', deleted_at,
            'sku', sku,
            'release_qty', allocated_qty
        ) ORDER BY allocation_id), '[]'::jsonb),
        COALESCE(array_agg(allocation_id ORDER BY allocation_id), ARRAY[]::UUID[]),
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'EMPTY'))
    INTO v_rows, v_target_ids, v_hash
    FROM targets;

    RETURN jsonb_build_object(
        'tenant_id', p_tenant_id,
        'count', COALESCE(array_length(v_target_ids, 1), 0),
        'target_ids', v_target_ids,
        'snapshot_hash', v_hash,
        'diff', v_rows
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_apply_release_orphan_allocations(
    p_tenant_id UUID,
    p_target_allocation_ids UUID[],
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
    v_diff JSONB;
    v_deleted_count INT := 0;
BEGIN
    IF p_tenant_id IS NULL OR p_actor_id IS NULL THEN
        RAISE EXCEPTION 'p_tenant_id and p_actor_id are required';
    END IF;
    IF LENGTH(TRIM(COALESCE(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Audit reason must be at least 5 characters';
    END IF;
    IF p_target_allocation_ids IS NULL OR COALESCE(array_length(p_target_allocation_ids, 1), 0) = 0 THEN
        RETURN jsonb_build_object('applied', 0, 'message', 'No target allocations provided');
    END IF;

    -- Lock target allocations atomically
    PERFORM oia.id
    FROM public.order_item_allocations oia
    JOIN public.order_items oi ON oi.id = oia.order_item_id
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.tenant_id = p_tenant_id
      AND oia.id = ANY(p_target_allocation_ids)
    ORDER BY oia.id ASC
    FOR UPDATE OF oia NOWAIT;

    WITH current_targets AS (
        SELECT oia.id AS allocation_id, o.order_no, oia.allocated_qty
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        WHERE o.tenant_id = p_tenant_id
          AND oia.id = ANY(p_target_allocation_ids)
          AND (o.deleted_at IS NOT NULL OR o.status::TEXT IN ('SHIPPED', 'DISPATCHED', 'CANCELED'))
    )
    SELECT
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'EMPTY')),
        COALESCE(jsonb_agg(jsonb_build_object(
            'allocation_id', allocation_id,
            'order_no', order_no,
            'released_qty', allocated_qty
        ) ORDER BY allocation_id), '[]'::jsonb)
    INTO v_current_hash, v_diff
    FROM current_targets;

    IF v_current_hash IS DISTINCT FROM p_snapshot_hash THEN
        RAISE EXCEPTION 'CONFLICT_STALE_PREVIEW: Orphan allocations changed since preview. Please re-run preview.';
    END IF;

    -- DELETE fires trg_allocations_cleanup which decrements inventory.allocated_qty atomically
    DELETE FROM public.order_item_allocations oia
    USING public.order_items oi, public.orders o
    WHERE oia.order_item_id = oi.id
      AND oi.order_id = o.id
      AND o.tenant_id = p_tenant_id
      AND oia.id = ANY(p_target_allocation_ids)
      AND (o.deleted_at IS NOT NULL OR o.status::TEXT IN ('SHIPPED', 'DISPATCHED', 'CANCELED'));

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    INSERT INTO public.audit_logs (
        tenant_id, actor_id, actor_name, actor_role, source_app,
        action_type, entity_type, entity_id, description, diff_data
    ) VALUES (
        p_tenant_id,
        p_actor_id,
        COALESCE((SELECT TRIM(first_name || ' ' || COALESCE(last_name, '')) FROM public.users WHERE id = p_actor_id), 'Platform Admin'),
        'SUPER_ADMIN',
        'GLIFE-WEB-APP',
        'INVENTORY_ADJUST',
        'INVENTORY',
        p_snapshot_hash,
        '[DB Control] Orphan allocations released (' || v_deleted_count || ' rows): ' || TRIM(p_reason),
        jsonb_build_object('reason', TRIM(p_reason), 'snapshot_hash', p_snapshot_hash, 'released', v_diff)
    );

    RETURN jsonb_build_object('applied', v_deleted_count, 'snapshot_hash', p_snapshot_hash);
END;
$$;

-- ==============================================================================
-- 3. Safe-Write Repair #3: Release Cancelled-Category Allocations (Preview -> Apply)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.admin_preview_release_cancelled_cat_allocations(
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
    WITH targets AS (
        SELECT
            oia.id AS allocation_id,
            oia.inventory_id,
            o.order_no,
            i.sku,
            i.category,
            oia.allocated_qty
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        JOIN public.items i ON i.id = oi.item_id
        WHERE o.tenant_id = p_tenant_id
          AND o.deleted_at IS NULL
          AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
          AND jsonb_typeof(COALESCE(o.cancelled_categories, '[]'::jsonb)) = 'array'
          AND EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(o.cancelled_categories) elem
              WHERE UPPER(TRIM(elem)) = UPPER(TRIM(COALESCE(i.category, '')))
          )
        ORDER BY oia.id ASC
        LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500)
    )
    SELECT
        COALESCE(jsonb_agg(jsonb_build_object(
            'allocation_id', allocation_id,
            'inventory_id', inventory_id,
            'order_no', order_no,
            'sku', sku,
            'category', category,
            'release_qty', allocated_qty
        ) ORDER BY allocation_id), '[]'::jsonb),
        COALESCE(array_agg(allocation_id ORDER BY allocation_id), ARRAY[]::UUID[]),
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'EMPTY'))
    INTO v_rows, v_target_ids, v_hash
    FROM targets;

    RETURN jsonb_build_object(
        'tenant_id', p_tenant_id,
        'count', COALESCE(array_length(v_target_ids, 1), 0),
        'target_ids', v_target_ids,
        'snapshot_hash', v_hash,
        'diff', v_rows
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_apply_release_cancelled_cat_allocations(
    p_tenant_id UUID,
    p_target_allocation_ids UUID[],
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
    v_diff JSONB;
    v_deleted_count INT := 0;
BEGIN
    IF p_tenant_id IS NULL OR p_actor_id IS NULL THEN
        RAISE EXCEPTION 'p_tenant_id and p_actor_id are required';
    END IF;
    IF LENGTH(TRIM(COALESCE(p_reason, ''))) < 5 THEN
        RAISE EXCEPTION 'Audit reason must be at least 5 characters';
    END IF;
    IF p_target_allocation_ids IS NULL OR COALESCE(array_length(p_target_allocation_ids, 1), 0) = 0 THEN
        RETURN jsonb_build_object('applied', 0, 'message', 'No target allocations provided');
    END IF;

    PERFORM oia.id
    FROM public.order_item_allocations oia
    JOIN public.order_items oi ON oi.id = oia.order_item_id
    JOIN public.orders o ON o.id = oi.order_id
    WHERE o.tenant_id = p_tenant_id
      AND oia.id = ANY(p_target_allocation_ids)
    ORDER BY oia.id ASC
    FOR UPDATE OF oia NOWAIT;

    WITH current_targets AS (
        SELECT oia.id AS allocation_id, o.order_no, i.category, oia.allocated_qty
        FROM public.order_item_allocations oia
        JOIN public.order_items oi ON oi.id = oia.order_item_id
        JOIN public.orders o ON o.id = oi.order_id
        JOIN public.items i ON i.id = oi.item_id
        WHERE o.tenant_id = p_tenant_id
          AND oia.id = ANY(p_target_allocation_ids)
          AND o.deleted_at IS NULL
          AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
          AND jsonb_typeof(COALESCE(o.cancelled_categories, '[]'::jsonb)) = 'array'
          AND EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(o.cancelled_categories) elem
              WHERE UPPER(TRIM(elem)) = UPPER(TRIM(COALESCE(i.category, '')))
          )
    )
    SELECT
        md5(COALESCE(string_agg(allocation_id::TEXT || ':' || allocated_qty::TEXT, '|' ORDER BY allocation_id), 'EMPTY')),
        COALESCE(jsonb_agg(jsonb_build_object(
            'allocation_id', allocation_id,
            'order_no', order_no,
            'category', category,
            'released_qty', allocated_qty
        ) ORDER BY allocation_id), '[]'::jsonb)
    INTO v_current_hash, v_diff
    FROM current_targets;

    IF v_current_hash IS DISTINCT FROM p_snapshot_hash THEN
        RAISE EXCEPTION 'CONFLICT_STALE_PREVIEW: Cancelled-category allocations changed since preview. Please re-run preview.';
    END IF;

    DELETE FROM public.order_item_allocations oia
    USING public.order_items oi, public.orders o, public.items i
    WHERE oia.order_item_id = oi.id
      AND oi.order_id = o.id
      AND oi.item_id = i.id
      AND o.tenant_id = p_tenant_id
      AND oia.id = ANY(p_target_allocation_ids)
      AND o.deleted_at IS NULL
      AND o.status::TEXT NOT IN ('SHIPPED', 'DISPATCHED', 'CANCELED')
      AND jsonb_typeof(COALESCE(o.cancelled_categories, '[]'::jsonb)) = 'array'
      AND EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(o.cancelled_categories) elem
          WHERE UPPER(TRIM(elem)) = UPPER(TRIM(COALESCE(i.category, '')))
      );

    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    INSERT INTO public.audit_logs (
        tenant_id, actor_id, actor_name, actor_role, source_app,
        action_type, entity_type, entity_id, description, diff_data
    ) VALUES (
        p_tenant_id,
        p_actor_id,
        COALESCE((SELECT TRIM(first_name || ' ' || COALESCE(last_name, '')) FROM public.users WHERE id = p_actor_id), 'Platform Admin'),
        'SUPER_ADMIN',
        'GLIFE-WEB-APP',
        'INVENTORY_ADJUST',
        'INVENTORY',
        p_snapshot_hash,
        '[DB Control] Cancelled-category allocations released (' || v_deleted_count || ' rows): ' || TRIM(p_reason),
        jsonb_build_object('reason', TRIM(p_reason), 'snapshot_hash', p_snapshot_hash, 'released', v_diff)
    );

    RETURN jsonb_build_object('applied', v_deleted_count, 'snapshot_hash', p_snapshot_hash);
END;
$$;

-- Strictly grant EXECUTE ONLY to service_role
REVOKE ALL ON FUNCTION public.admin_run_integrity_scan(UUID, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_run_integrity_scan(UUID, BOOLEAN) TO service_role;

REVOKE ALL ON FUNCTION public.admin_preview_release_orphan_allocations(UUID, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_preview_release_orphan_allocations(UUID, INT) TO service_role;

REVOKE ALL ON FUNCTION public.admin_apply_release_orphan_allocations(UUID, UUID[], TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_apply_release_orphan_allocations(UUID, UUID[], TEXT, TEXT, UUID) TO service_role;

REVOKE ALL ON FUNCTION public.admin_preview_release_cancelled_cat_allocations(UUID, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_preview_release_cancelled_cat_allocations(UUID, INT) TO service_role;

REVOKE ALL ON FUNCTION public.admin_apply_release_cancelled_cat_allocations(UUID, UUID[], TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_apply_release_cancelled_cat_allocations(UUID, UUID[], TEXT, TEXT, UUID) TO service_role;

NOTIFY pgrst, 'reload schema';
