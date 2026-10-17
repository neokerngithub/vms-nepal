ALTER TABLE public.records ADD COLUMN is_deleted boolean NOT NULL DEFAULT false;
UPDATE public.records SET is_deleted = (status <> 'active');

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read audit history" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX audit_logs_chronological ON public.audit_logs (created_at DESC, id DESC);

CREATE FUNCTION public.records_deletion_sync() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF (NEW.is_deleted OR NEW.status <> 'active') AND NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only administrators can remove records'; END IF;
    NEW.is_deleted := NEW.status <> 'active' OR NEW.is_deleted;
    IF NEW.is_deleted AND NEW.status = 'active' THEN NEW.status := 'deleted'; END IF;
  ELSE
    IF NEW.is_deleted IS DISTINCT FROM OLD.is_deleted THEN
      IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only administrators can remove or restore records'; END IF;
      NEW.status := CASE WHEN NEW.is_deleted THEN 'deleted' ELSE 'active' END;
    END IF;
    NEW.is_deleted := NEW.status <> 'active';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER zz_records_deletion_sync BEFORE INSERT OR UPDATE ON public.records FOR EACH ROW EXECUTE FUNCTION public.records_deletion_sync();

CREATE FUNCTION public.log_admin_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE kind text; entity uuid; info jsonb;
BEGIN
  IF TG_TABLE_NAME = 'records' THEN
    IF TG_OP = 'DELETE' THEN kind := 'permanently_deleted'; entity := OLD.id; info := jsonb_build_object('locality', OLD.locality, 'district', OLD.district);
    ELSIF TG_OP = 'INSERT' THEN kind := 'created'; entity := NEW.id; info := jsonb_build_object('locality', NEW.locality, 'district', NEW.district);
    ELSE
      entity := NEW.id; info := jsonb_build_object('locality', NEW.locality, 'district', NEW.district);
      kind := CASE WHEN NEW.is_deleted AND NOT OLD.is_deleted THEN 'soft_deleted' WHEN NOT NEW.is_deleted AND OLD.is_deleted THEN 'restored' ELSE 'edited' END;
    END IF;
  ELSIF TG_TABLE_NAME = 'gov_rates' THEN
    entity := NEW.id; info := jsonb_build_object('district_office', NEW.district_office, 'fiscal_year', NEW.fiscal_year);
    kind := CASE WHEN TG_OP = 'INSERT' THEN 'contributed' WHEN NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN NEW.approval_status ELSE 'edited' END;
  ELSE
    entity := NEW.id; info := jsonb_build_object('record_id', NEW.record_id);
    kind := 'report_resolved';
  END IF;
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details) VALUES (auth.uid(), kind, TG_TABLE_NAME, entity, info);
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER records_audit AFTER INSERT OR UPDATE OR DELETE ON public.records FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity();
CREATE TRIGGER rates_audit AFTER INSERT OR UPDATE ON public.gov_rates FOR EACH ROW EXECUTE FUNCTION public.log_admin_activity();
CREATE TRIGGER reports_audit AFTER UPDATE ON public.record_reports FOR EACH ROW WHEN (NEW.resolved IS DISTINCT FROM OLD.resolved) EXECUTE FUNCTION public.log_admin_activity();

CREATE FUNCTION public.admin_overview() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT jsonb_build_object(
    'records', COALESCE((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.updated_at DESC) FROM public.records r), '[]'::jsonb),
    'profiles', COALESCE((SELECT jsonb_agg(to_jsonb(p) || jsonb_build_object('is_valuator', EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id=p.id AND ur.role='valuator')) ORDER BY p.full_name) FROM public.profiles p), '[]'::jsonb),
    'rates', COALESCE((SELECT jsonb_agg(to_jsonb(g) ORDER BY g.created_at) FROM public.gov_rates g WHERE g.approval_status='pending_approval'), '[]'::jsonb),
    'reports', COALESCE((SELECT jsonb_agg(to_jsonb(rr) ORDER BY rr.created_at) FROM public.record_reports rr WHERE NOT rr.resolved), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.admin_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_overview() TO authenticated;

CREATE FUNCTION public.admin_resolve_report(_report_id uuid, _remove_record boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE target uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  SELECT record_id INTO target FROM public.record_reports WHERE id=_report_id AND NOT resolved FOR UPDATE;
  IF target IS NULL THEN RAISE EXCEPTION 'Report no longer pending'; END IF;
  IF _remove_record THEN UPDATE public.records SET status='deleted', is_deleted=true WHERE id=target; END IF;
  UPDATE public.record_reports SET resolved=true WHERE id=_report_id;
END; $$;
REVOKE ALL ON FUNCTION public.admin_resolve_report(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(uuid, boolean) TO authenticated;

CREATE FUNCTION public.admin_permanently_delete_record(_record_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM 1 FROM public.records WHERE id=_record_id AND is_deleted AND status <> 'active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only records in the recycle bin can be permanently deleted'; END IF;
  DELETE FROM public.record_reports WHERE record_id=_record_id;
  DELETE FROM public.records WHERE id=_record_id AND is_deleted;
END; $$;
REVOKE ALL ON FUNCTION public.admin_permanently_delete_record(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_permanently_delete_record(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.records_deletion_sync() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_admin_activity() FROM PUBLIC, anon, authenticated;
