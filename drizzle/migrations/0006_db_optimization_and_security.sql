-- 1. Performance indexes for records, gov_rates, record_reports, and profiles
CREATE INDEX IF NOT EXISTS records_status_created_at_idx ON public.records (status, created_at DESC);
CREATE INDEX IF NOT EXISTS records_created_by_created_at_idx ON public.records (created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS records_coords_idx ON public.records (lat, lng);

CREATE INDEX IF NOT EXISTS gov_rates_status_office_idx ON public.gov_rates (approval_status, district_office ASC);
CREATE INDEX IF NOT EXISTS gov_rates_submitted_by_idx ON public.gov_rates (submitted_by);

CREATE INDEX IF NOT EXISTS record_reports_record_id_idx ON public.record_reports (record_id);
CREATE INDEX IF NOT EXISTS record_reports_resolved_created_idx ON public.record_reports (resolved, created_at DESC);
CREATE INDEX IF NOT EXISTS record_reports_reporter_id_idx ON public.record_reports (reporter_id);

CREATE INDEX IF NOT EXISTS profiles_verification_status_idx ON public.profiles (verification_status);

-- 2. Lock down trigger and internal SECURITY DEFINER functions from direct RPC execution
REVOKE EXECUTE ON FUNCTION public.gov_rates_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.profiles_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.records_guard() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.records_deletion_sync() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_user_confirmed() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_admin_activity() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_super_admin(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated;

-- Restrict helper & admin RPCs to authenticated & service_role only (no anon)
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.can_contribute_rates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_contribute_rates(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_overview() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_permanently_delete_record(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_permanently_delete_record(uuid) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.admin_resolve_report(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(uuid, boolean) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.review_verification(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_verification(uuid, boolean) TO authenticated, service_role;

-- Ensure profile_directory is only readable by authenticated users
REVOKE ALL ON public.profile_directory FROM PUBLIC, anon;
GRANT SELECT ON public.profile_directory TO authenticated, service_role;

-- 3. Optimize RLS policies with (select auth.uid()) InitPlan caching (same access rules, faster evaluation)
DROP POLICY IF EXISTS "Admins read audit history" ON public.audit_logs;
CREATE POLICY "Admins read audit history" ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Admins moderate rates" ON public.gov_rates;
CREATE POLICY "Admins moderate rates" ON public.gov_rates
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Read approved, own, or admin" ON public.gov_rates;
CREATE POLICY "Read approved, own, or admin" ON public.gov_rates
  FOR SELECT TO authenticated
  USING (
    approval_status = 'approved'
    OR submitted_by = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Verified valuators and admins contribute rates" ON public.gov_rates;
CREATE POLICY "Verified valuators and admins contribute rates" ON public.gov_rates
  FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = (select auth.uid())
    AND (select public.can_contribute_rates((select auth.uid())))
  );

DROP POLICY IF EXISTS "Own profile or admin can read" ON public.profiles;
CREATE POLICY "Own profile or admin can read" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Own profile or admin can update" ON public.profiles;
CREATE POLICY "Own profile or admin can update" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  )
  WITH CHECK (
    id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Admins resolve reports" ON public.record_reports;
CREATE POLICY "Admins resolve reports" ON public.record_reports
  FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

DROP POLICY IF EXISTS "Non-creators report records" ON public.record_reports;
CREATE POLICY "Non-creators report records" ON public.record_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.records r
      WHERE r.id = record_reports.record_id AND r.created_by <> (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Reporters and admins read reports" ON public.record_reports;
CREATE POLICY "Reporters and admins read reports" ON public.record_reports
  FOR SELECT TO authenticated
  USING (
    reporter_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Creators and admins update records" ON public.records;
CREATE POLICY "Creators and admins update records" ON public.records
  FOR UPDATE TO authenticated
  USING (
    created_by = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  )
  WITH CHECK (
    created_by = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Signed-in users read active records" ON public.records;
CREATE POLICY "Signed-in users read active records" ON public.records
  FOR SELECT TO authenticated
  USING (
    status = 'active'
    OR created_by = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );

DROP POLICY IF EXISTS "Valuators create own records" ON public.records;
CREATE POLICY "Valuators create own records" ON public.records
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (select auth.uid())
    AND (
      (select public.has_role((select auth.uid()), 'valuator'::public.app_role))
      OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    )
  );

DROP POLICY IF EXISTS "Users read own roles, admins read all" ON public.user_roles;
CREATE POLICY "Users read own roles, admins read all" ON public.user_roles
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  );
