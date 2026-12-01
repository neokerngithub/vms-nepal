CREATE OR REPLACE FUNCTION public.can_contribute_rates(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
    OR (
      public.has_role(_user_id, 'valuator')
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = _user_id AND p.verification_status = 'verified'
      )
    )
$$;

REVOKE EXECUTE ON FUNCTION public.can_contribute_rates(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_contribute_rates(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users contribute rates" ON public.gov_rates;
CREATE POLICY "Verified valuators and admins contribute rates"
  ON public.gov_rates FOR INSERT TO authenticated
  WITH CHECK (
    submitted_by = auth.uid()
    AND public.can_contribute_rates(auth.uid())
  );

DROP POLICY IF EXISTS "Users upload own rate docs" ON storage.objects;
CREATE POLICY "Verified valuators and admins upload rate docs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'rate-docs'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND public.can_contribute_rates(auth.uid())
  );