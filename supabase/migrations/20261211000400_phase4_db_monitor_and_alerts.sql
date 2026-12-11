-- ==============================================================================
-- Phase 4: Automated DB Control Plane Monitor Runs & Debounced Alert Deliveries
-- Target: Shared Supabase (wms-app / xafuvgescooxnovifpwm)
-- Design: docs/web-app/03_TRD.md Section 13
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.db_monitor_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    execution_id TEXT NOT NULL UNIQUE,
    trigger_source TEXT NOT NULL CHECK (trigger_source IN ('SCHEDULE', 'MANUAL_ADMIN')),
    scheduled_at TIMESTAMPTZ,
    status TEXT NOT NULL CHECK (status IN ('SUCCESS', 'DEGRADED', 'FAILED')),
    db_latency_ms INTEGER,
    connections_used_pct NUMERIC(5,2),
    active_locks_count INTEGER NOT NULL DEFAULT 0,
    lint_warnings_count INTEGER NOT NULL DEFAULT 0,
    critical_integrity_count INTEGER NOT NULL DEFAULT 0,
    high_integrity_count INTEGER NOT NULL DEFAULT 0,
    alerts_dispatched INTEGER NOT NULL DEFAULT 0,
    alerts_suppressed INTEGER NOT NULL DEFAULT 0,
    summary_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_db_monitor_runs_started_at
    ON public.db_monitor_runs (started_at DESC);

CREATE TABLE IF NOT EXISTS public.db_alert_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id UUID REFERENCES public.db_monitor_runs(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    alert_key TEXT NOT NULL,
    severity TEXT NOT NULL CHECK (severity IN ('CRITICAL', 'HIGH', 'MEDIUM')),
    finding_fingerprint TEXT NOT NULL,
    channel TEXT NOT NULL CHECK (channel IN ('WEBHOOK', 'IN_APP', 'EMAIL')),
    delivery_status TEXT NOT NULL CHECK (
        delivery_status IN ('SENT', 'SUPPRESSED_DEBOUNCE', 'SKIPPED_NO_CHANNEL', 'FAILED')
    ),
    http_status INTEGER,
    title TEXT NOT NULL,
    detail JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message TEXT,
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_db_alert_deliveries_debounce
    ON public.db_alert_deliveries (alert_key, finding_fingerprint, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_db_alert_deliveries_sent_at
    ON public.db_alert_deliveries (sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_db_alert_deliveries_run_id
    ON public.db_alert_deliveries (run_id);

-- ==============================================================================
-- Row Level Security (Platform SUPER_ADMIN Read-Only; service_role writes)
-- ==============================================================================
ALTER TABLE public.db_monitor_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.db_monitor_runs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.db_alert_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.db_alert_deliveries FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.db_monitor_runs FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.db_alert_deliveries FROM PUBLIC, anon;

GRANT SELECT ON TABLE public.db_monitor_runs TO authenticated;
GRANT SELECT ON TABLE public.db_alert_deliveries TO authenticated;

GRANT ALL ON TABLE public.db_monitor_runs TO service_role;
GRANT ALL ON TABLE public.db_alert_deliveries TO service_role;

DROP POLICY IF EXISTS "db_monitor_runs_super_admin_select" ON public.db_monitor_runs;
CREATE POLICY "db_monitor_runs_super_admin_select"
ON public.db_monitor_runs
FOR SELECT
TO authenticated
USING (public.is_platform_super_admin());

DROP POLICY IF EXISTS "db_alert_deliveries_super_admin_select" ON public.db_alert_deliveries;
CREATE POLICY "db_alert_deliveries_super_admin_select"
ON public.db_alert_deliveries
FOR SELECT
TO authenticated
USING (public.is_platform_super_admin());

COMMENT ON TABLE public.db_monitor_runs IS
    'Execution log for Vercel Schedules (db-control-monitor) and manual SUPER_ADMIN DB health & integrity probes.';

COMMENT ON TABLE public.db_alert_deliveries IS
    'Fingerprint-debounced alert delivery audit trail for DB Control Plane anomalies.';
