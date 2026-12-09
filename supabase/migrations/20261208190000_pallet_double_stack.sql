-- ==============================================================================
-- WMS-G & WMS: DOUBLE STACK (2단 적재 팔렛) 지원 마이그레이션
-- Target: Supabase PostgreSQL (WMS Shared DB)
-- Migration Date: 2026-12-08
-- ==============================================================================

-- 1. pallets 테이블에 stack_count 컬럼 추가 (1 = 일반 단적, 2 = DOUBLE STACK)
ALTER TABLE public.pallets
ADD COLUMN IF NOT EXISTS stack_count SMALLINT NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_pallets_stack_count'
  ) THEN
    ALTER TABLE public.pallets
    ADD CONSTRAINT chk_pallets_stack_count CHECK (stack_count >= 1 AND stack_count <= 3);
  END IF;
END $$;

COMMENT ON COLUMN public.pallets.stack_count IS '적재 단수 (1: 일반 단적 1PLT, 2: DOUBLE STACK 실물 2PLT)';

-- 2. v_warehouse_summary 뷰 확장 (기존 7개 컬럼 순서/타입 100% 보존 + 말미 3개 컬럼 추가)
CREATE OR REPLACE VIEW public.v_warehouse_summary AS
SELECT
    l.id AS location_id,
    l.code AS location_code,
    l.zone_type,
    COUNT(CASE WHEN p.status = 'STORED' THEN p.id END) AS stored_pallet_count,
    CASE
        WHEN BOOL_OR(p.status = 'RESERVED') OR l.code IN (
            '1-R-01-FLOOR', '1-R-01-A', '1-R-01-B', '1-R-01-C',
            '1-R-02-FLOOR', '1-R-02-A', '1-R-02-B', '1-R-02-C',
            '2-L-01-FLOOR', '2-L-01-A', '2-L-01-B', '2-L-01-C',
            '2-L-02-FLOOR', '2-L-02-A', '2-L-02-B', '2-L-02-C',
            '2-R-01-FLOOR', '2-R-01-A', '2-R-01-B', '2-R-01-C',
            '2-R-02-FLOOR', '2-R-02-A', '2-R-02-B', '2-R-02-C'
        ) THEN '예약'
        WHEN COUNT(CASE WHEN p.status = 'STORED' THEN p.id END) > 0 THEN '보관중'
        ELSE '빈자리'
    END AS slot_status,
    STRING_AGG(DISTINCT CASE WHEN p.status = 'STORED' THEN p.batch_no WHEN p.status = 'RESERVED' THEN 'RESERVED' END, ', ') AS batch_list,
    STRING_AGG(CASE WHEN p.status = 'STORED' THEN p.pallet_no WHEN p.status = 'RESERVED' THEN '예약' END, ', ' ORDER BY p.pallet_no) AS pallet_list,
    COALESCE(SUM(CASE WHEN p.status = 'STORED' THEN COALESCE(p.stack_count, 1) ELSE 0 END), 0)::BIGINT AS physical_pallet_count,
    COALESCE(MAX(CASE WHEN p.status = 'STORED' THEN COALESCE(p.stack_count, 1) ELSE 0 END), 0)::INT AS max_stack_count,
    COALESCE(BOOL_OR(p.status = 'STORED' AND COALESCE(p.stack_count, 1) >= 2), FALSE) AS is_double_stack
FROM public.locations l
LEFT JOIN public.pallets p
    ON l.id = p.location_id AND p.status IN ('STORED', 'RESERVED')
GROUP BY l.id, l.code, l.zone_type;
