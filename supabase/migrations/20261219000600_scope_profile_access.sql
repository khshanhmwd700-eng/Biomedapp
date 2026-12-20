-- Limit profile exposure and require server-side authority for directory reads.
BEGIN;

CREATE OR REPLACE FUNCTION public.biomedapp_can_view_member_directory()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT public.biomedapp_is_current_user_owner() OR EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role IN ('super_admin', 'content_manager')
      AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_can_view_member_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_can_view_member_directory() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO service_role;

DROP POLICY IF EXISTS biomedapp_profiles_read_scoped ON public.profiles;
CREATE POLICY biomedapp_profiles_read_scoped ON public.profiles
FOR SELECT TO authenticated
USING (id = auth.uid() OR public.biomedapp_can_view_member_directory());
DROP POLICY IF EXISTS biomedapp_profiles_read_guard ON public.profiles;
CREATE POLICY biomedapp_profiles_read_guard ON public.profiles
AS RESTRICTIVE FOR SELECT TO authenticated
USING (id = auth.uid() OR public.biomedapp_can_view_member_directory());

DROP POLICY IF EXISTS biomedapp_profiles_insert_self ON public.profiles;
CREATE POLICY biomedapp_profiles_insert_self ON public.profiles
FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS biomedapp_profiles_insert_guard ON public.profiles;
CREATE POLICY biomedapp_profiles_insert_guard ON public.profiles
AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS biomedapp_profiles_update_self_or_owner ON public.profiles;
CREATE POLICY biomedapp_profiles_update_self_or_owner ON public.profiles
FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.biomedapp_is_current_user_owner())
WITH CHECK (id = auth.uid() OR public.biomedapp_is_current_user_owner());
DROP POLICY IF EXISTS biomedapp_profiles_update_guard ON public.profiles;
CREATE POLICY biomedapp_profiles_update_guard ON public.profiles
AS RESTRICTIVE FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.biomedapp_is_current_user_owner())
WITH CHECK (id = auth.uid() OR public.biomedapp_is_current_user_owner());

REVOKE DELETE ON TABLE public.profiles FROM authenticated;
COMMIT;
