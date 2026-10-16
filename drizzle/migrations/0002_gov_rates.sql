CREATE TABLE public.gov_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year text NOT NULL,
  district_office text NOT NULL,
  source_type text NOT NULL DEFAULT 'pdf',
  file_path text,
  url text,
  approval_status text NOT NULL DEFAULT 'pending_approval',
  submitted_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX gov_rates_unique_year_office ON public.gov_rates (fiscal_year, lower(trim(district_office))) WHERE approval_status <> 'rejected';
GRANT SELECT, INSERT, UPDATE ON public.gov_rates TO authenticated;
GRANT ALL ON public.gov_rates TO service_role;
ALTER TABLE public.gov_rates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read approved, own, or admin" ON public.gov_rates FOR SELECT TO authenticated
  USING (approval_status = 'approved' OR submitted_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users contribute rates" ON public.gov_rates FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid());
CREATE POLICY "Admins moderate rates" ON public.gov_rates FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.gov_rates_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.approval_status := CASE WHEN public.has_role(auth.uid(), 'admin') THEN 'approved' ELSE 'pending_approval' END;
  ELSIF NEW.approval_status NOT IN ('approved','pending_approval','rejected') THEN
    RAISE EXCEPTION 'Invalid status';
  END IF;
  IF NEW.source_type NOT IN ('pdf','link') THEN RAISE EXCEPTION 'Invalid source type'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER gov_rates_guard BEFORE INSERT OR UPDATE ON public.gov_rates FOR EACH ROW EXECUTE FUNCTION public.gov_rates_guard();

CREATE POLICY "Signed-in read rate docs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'rate-docs');
CREATE POLICY "Users upload own rate docs" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'rate-docs' AND (storage.foldername(name))[1] = auth.uid()::text);