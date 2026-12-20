-- Experimental only: append-only records for committed canonical-owner rank decisions.
-- Depends on the seven checked-in repair migrations. No historical audit is backfilled.
BEGIN;

CREATE TABLE public.biomedapp_rank_decision_audit (
  request_id text PRIMARY KEY,
  decision text NOT NULL CHECK (decision IN ('approved','rejected')),
  actor_id uuid NOT NULL,
  target_id uuid NOT NULL,
  applied_role text,
  decided_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT biomedapp_rank_decision_role_check CHECK (
    (decision = 'approved' AND applied_role IS NOT NULL AND applied_role IN ('contributor','reviewer','editor','content_manager'))
    OR (decision = 'rejected' AND applied_role IS NULL)
  )
);
-- Nothing in this table is exposed via client RLS, even to the app owner.
ALTER TABLE public.biomedapp_rank_decision_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.biomedapp_rank_decision_audit FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.biomedapp_keep_rank_decision_audit_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Rank decision audit is append-only';
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_keep_rank_decision_audit_append_only() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER biomedapp_rank_decision_audit_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON public.biomedapp_rank_decision_audit
FOR EACH STATEMENT EXECUTE FUNCTION public.biomedapp_keep_rank_decision_audit_append_only();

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
  IF request_row.id IS NULL OR request_row.status IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Pending rank request not found'; END IF;
  role_key := lower(regexp_replace(coalesce(request_row.requested_role, ''), '\s+', '_', 'g'));
  IF role_key NOT IN ('contributor', 'reviewer', 'editor', 'content_manager') THEN RAISE EXCEPTION 'Invalid requested role'; END IF;
  BEGIN
    SELECT p.* INTO STRICT target FROM public.profiles p JOIN auth.users u ON u.id = p.id
    WHERE lower(u.email) = lower(request_row.email) AND u.email_confirmed_at IS NOT NULL FOR UPDATE OF p;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION 'A unique confirmed target account is required';
  END;
  IF target.id = canonical_id OR target.role = 'owner' THEN RAISE EXCEPTION 'Target account is protected'; END IF;
  UPDATE public.profiles SET role = role_key WHERE id = target.id;
  UPDATE public.rank_requests SET status = 'approved' WHERE id::text = p_request_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Rank request changed during approval'; END IF;
  INSERT INTO public.biomedapp_rank_decision_audit(request_id,decision,actor_id,target_id,applied_role)
  VALUES(request_row.id::text,'approved',canonical_id,target.id,role_key);
  RETURN jsonb_build_object('id', request_row.id::text, 'status', 'approved', 'role', role_key);
END;
$$;

CREATE OR REPLACE FUNCTION public.biomedapp_reject_rank_request(p_request_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid; request_row public.rank_requests%ROWTYPE; target_id uuid;
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id
  FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_id';
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM canonical_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Canonical owner authorization required'; END IF;
  SELECT * INTO request_row FROM public.rank_requests WHERE id::text = p_request_id FOR UPDATE;
  IF request_row.id IS NULL OR request_row.status IS DISTINCT FROM 'pending' THEN RAISE EXCEPTION 'Pending rank request not found'; END IF;
  BEGIN
    SELECT u.id INTO STRICT target_id FROM auth.users u
    WHERE lower(u.email) = lower(request_row.email) AND u.email_confirmed_at IS NOT NULL FOR SHARE OF u;
  EXCEPTION WHEN no_data_found OR too_many_rows THEN
    RAISE EXCEPTION 'A unique confirmed target account is required';
  END;
  UPDATE public.rank_requests SET status = 'rejected' WHERE id::text = p_request_id AND status = 'pending';
  IF NOT FOUND THEN RAISE EXCEPTION 'Rank request changed during rejection'; END IF;
  INSERT INTO public.biomedapp_rank_decision_audit(request_id,decision,actor_id,target_id)
  VALUES(request_row.id::text,'rejected',canonical_id,target_id);
  RETURN jsonb_build_object('id', request_row.id::text, 'status', 'rejected');
END;
$$;

REVOKE ALL ON FUNCTION public.biomedapp_approve_rank_request(text), public.biomedapp_reject_rank_request(text) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_approve_rank_request(text), public.biomedapp_reject_rank_request(text) TO authenticated;

COMMIT;
