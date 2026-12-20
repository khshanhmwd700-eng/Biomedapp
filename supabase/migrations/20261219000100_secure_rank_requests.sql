-- Keep rank requests private and make role approval/rejection atomic and owner-only.
BEGIN;

CREATE OR REPLACE FUNCTION public.biomedapp_guard_profile_security_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid;
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id
  FROM public.biomedapp_security_settings
  WHERE setting_key = 'canonical_owner_id';

  -- A client may create only a student profile. Never trust role/status values
  -- supplied during signup, even when the row is otherwise self-owned.
  IF TG_OP = 'INSERT'
     AND auth.uid() IS DISTINCT FROM canonical_id
     AND coalesce(auth.role(), '') <> 'service_role' THEN
    NEW.role := 'student';
    NEW.is_suspended := false;
  END IF;

  IF TG_OP = 'UPDATE'
     AND (NEW.role IS DISTINCT FROM OLD.role
       OR NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.is_suspended IS DISTINCT FROM OLD.is_suspended)
     AND auth.uid() IS DISTINCT FROM canonical_id
     AND coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Only the canonical owner may change account roles or status';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_guard_profile_security_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS biomedapp_guard_profile_security_fields ON public.profiles;
CREATE TRIGGER biomedapp_guard_profile_security_fields
BEFORE INSERT OR UPDATE OF role, is_active, is_suspended ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.biomedapp_guard_profile_security_fields();

ALTER TABLE public.rank_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rank_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rank_requests TO authenticated;
DO $$ DECLARE pol record; BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'rank_requests' LOOP
    EXECUTE format('DROP POLICY %I ON public.rank_requests', pol.policyname);
  END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.biomedapp_is_current_user_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT auth.uid() = (
    SELECT nullif(setting_value, '')::uuid FROM public.biomedapp_security_settings
    WHERE setting_key = 'canonical_owner_id'
  ) AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_is_current_user_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_is_current_user_owner() TO authenticated;
CREATE POLICY biomedapp_rank_requests_read_own_or_owner
ON public.rank_requests FOR SELECT TO authenticated
USING (
  lower(coalesce(email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  OR public.biomedapp_is_current_user_owner()
);

CREATE OR REPLACE FUNCTION public.biomedapp_submit_rank_request(p_requested_role text, p_note text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE requester auth.users%ROWTYPE; prof public.profiles%ROWTYPE; request_id text; role_key text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  role_key := lower(regexp_replace(coalesce(p_requested_role, ''), '\s+', '_', 'g'));
  IF role_key NOT IN ('contributor', 'reviewer', 'editor', 'content_manager') THEN RAISE EXCEPTION 'Invalid requested role'; END IF;
  IF length(trim(coalesce(p_note, ''))) < 1 OR length(p_note) > 600 THEN RAISE EXCEPTION 'A request note is required'; END IF;
  SELECT * INTO requester FROM auth.users WHERE id = auth.uid();
  IF requester.id IS NULL OR requester.email IS NULL OR requester.email_confirmed_at IS NULL THEN RAISE EXCEPTION 'A verified email is required'; END IF;
  SELECT * INTO prof FROM public.profiles WHERE id = requester.id;
  IF prof.id IS NULL OR prof.is_active IS FALSE OR prof.is_suspended IS TRUE THEN RAISE EXCEPTION 'Active profile required'; END IF;
  INSERT INTO public.rank_requests(full_name, email, university, requested_role, note, status)
  VALUES (coalesce(nullif(prof.full_name, ''), requester.email), lower(requester.email), coalesce(prof.university_name, prof.university, ''), role_key, trim(p_note), 'pending')
  RETURNING id::text INTO request_id;
  RETURN jsonb_build_object('id', request_id, 'status', 'pending');
END;
$$;

CREATE OR REPLACE FUNCTION public.biomedapp_approve_rank_request(p_request_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid; request_row public.rank_requests%ROWTYPE; target public.profiles%ROWTYPE; role_key text;
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id
  FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_id';
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM canonical_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Canonical owner authorization required'; END IF;
  SELECT * INTO request_row FROM public.rank_requests WHERE id::text = p_request_id FOR UPDATE;
  IF request_row.id IS NULL OR request_row.status <> 'pending' THEN RAISE EXCEPTION 'Pending rank request not found'; END IF;
  role_key := lower(regexp_replace(coalesce(request_row.requested_role, ''), '\s+', '_', 'g'));
  IF role_key NOT IN ('contributor', 'reviewer', 'editor', 'content_manager') THEN RAISE EXCEPTION 'Invalid requested role'; END IF;
  SELECT p.* INTO target FROM public.profiles p JOIN auth.users u ON u.id = p.id
  WHERE lower(u.email) = lower(request_row.email) FOR UPDATE OF p;
  IF target.id IS NULL OR target.id = canonical_id OR target.role = 'owner' THEN RAISE EXCEPTION 'Target account is missing or protected'; END IF;
  UPDATE public.profiles SET role = role_key WHERE id = target.id;
  UPDATE public.rank_requests SET status = 'approved' WHERE id::text = p_request_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Rank request changed during approval'; END IF;
  RETURN jsonb_build_object('id', request_row.id::text, 'status', 'approved', 'role', role_key, 'email', request_row.email, 'full_name', request_row.full_name);
END;
$$;

CREATE OR REPLACE FUNCTION public.biomedapp_reject_rank_request(p_request_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid; request_row public.rank_requests%ROWTYPE;
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id
  FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_id';
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM canonical_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Canonical owner authorization required'; END IF;
  UPDATE public.rank_requests SET status = 'rejected'
  WHERE id::text = p_request_id AND status = 'pending'
  RETURNING * INTO request_row;
  IF request_row.id IS NULL THEN RAISE EXCEPTION 'Pending rank request not found'; END IF;
  RETURN jsonb_build_object('id', request_row.id::text, 'status', 'rejected');
END;
$$;

REVOKE ALL ON FUNCTION public.biomedapp_submit_rank_request(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_approve_rank_request(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_reject_rank_request(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_is_current_user_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_submit_rank_request(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_approve_rank_request(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_reject_rank_request(text) TO authenticated;

COMMIT;
