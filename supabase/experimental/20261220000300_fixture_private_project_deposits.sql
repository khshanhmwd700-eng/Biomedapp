-- OPTIONAL: disposable fictional BIOMEDAPP fixture only. Never apply to a live app.
BEGIN;
DO $$
BEGIN
  IF to_regclass('public.dot_supabase_fixture_guard') IS NULL THEN
    RAISE EXCEPTION 'Requires the disposable BIOMEDAPP fixture';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.dot_supabase_fixture_guard
                 WHERE marker='biomedapp-dot-fictional-local-v1' AND ready)
     OR (SELECT count(*) FROM auth.users) <> 2
     OR (SELECT count(*) FROM auth.users WHERE email IN
         ('dot-owner@example.invalid','dot-student@university.invalid') AND email_confirmed_at IS NOT NULL) <> 2
     OR NOT EXISTS (SELECT 1 FROM auth.users u JOIN public.biomedapp_security_settings s
                    ON s.setting_key='canonical_owner_id' AND s.setting_value=u.id::text
                    WHERE u.email='dot-owner@example.invalid') THEN
    RAISE EXCEPTION 'Requires the ready disposable BIOMEDAPP fixture and fictional owner pin';
  END IF;
END $$;

CREATE TABLE public.dot_private_project_deposits (
  deposit_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id),
  registration_request uuid NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE(author_id,registration_request)
);
CREATE TABLE public.dot_private_project_revisions (
  deposit_id uuid NOT NULL REFERENCES public.dot_private_project_deposits(deposit_id),
  revision_no integer NOT NULL CHECK (revision_no>0),
  request_id uuid NOT NULL,
  label text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 160),
  revision_note text NOT NULL CHECK (char_length(revision_note)<=1000),
  recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(deposit_id,revision_no),
  UNIQUE(deposit_id,request_id)
);
ALTER TABLE public.dot_private_project_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_private_project_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dot_private_project_deposits, public.dot_private_project_revisions
  FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.dot_private_project_fixture_author() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.dot_supabase_fixture_guard WHERE marker='biomedapp-dot-fictional-local-v1' AND ready
  ) OR (SELECT count(*) FROM auth.users) <> 2 OR NOT EXISTS (
    SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id=u.id
    WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL AND p.is_active AND NOT p.is_suspended
    AND (u.email='dot-student@university.invalid' OR
        (u.email='dot-owner@example.invalid' AND public.biomedapp_is_current_user_owner()))
  ) THEN
    RAISE EXCEPTION 'Fictional fixture author required' USING ERRCODE='42501';
  END IF;
  RETURN v_uid;
END $$;

CREATE FUNCTION public.biomedapp_fixture_project_register(p_request uuid,p_label text,p_note text DEFAULT '')
RETURNS TABLE(deposit_id uuid,revision_no integer,registered_at timestamptz,recorded_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_author uuid := public.dot_private_project_fixture_author();
DECLARE v_deposit public.dot_private_project_deposits%ROWTYPE;
DECLARE v_revision public.dot_private_project_revisions%ROWTYPE;
BEGIN
  IF p_request IS NULL OR p_label IS NULL OR char_length(btrim(p_label)) NOT BETWEEN 1 AND 160
      OR p_note IS NULL OR char_length(p_note)>1000 THEN
    RAISE EXCEPTION 'Valid request and revision metadata required' USING ERRCODE='22023';
  END IF;
  INSERT INTO public.dot_private_project_deposits AS d(author_id,registration_request)
  VALUES (v_author,p_request) ON CONFLICT (author_id,registration_request) DO NOTHING
  RETURNING d.* INTO v_deposit;
  IF FOUND THEN
    INSERT INTO public.dot_private_project_revisions AS r(deposit_id,revision_no,request_id,label,revision_note)
    VALUES (v_deposit.deposit_id,1,p_request,btrim(p_label),p_note) RETURNING r.* INTO v_revision;
  ELSE
    SELECT d.* INTO STRICT v_deposit FROM public.dot_private_project_deposits d
      WHERE d.author_id=v_author AND d.registration_request=p_request;
    SELECT r.* INTO STRICT v_revision FROM public.dot_private_project_revisions r
      WHERE r.deposit_id=v_deposit.deposit_id AND r.revision_no=1;
    IF v_revision.label<>btrim(p_label) OR v_revision.revision_note<>p_note THEN
      RAISE EXCEPTION 'Request already recorded with different metadata' USING ERRCODE='22023';
    END IF;
  END IF;
  RETURN QUERY SELECT v_deposit.deposit_id,v_revision.revision_no,v_deposit.registered_at,v_revision.recorded_at;
END $$;

CREATE FUNCTION public.biomedapp_fixture_project_read(p_deposit uuid)
RETURNS TABLE(deposit_id uuid,revision_no integer,registered_at timestamptz,recorded_at timestamptz,label text,revision_note text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_author uuid := public.dot_private_project_fixture_author();
BEGIN
  RETURN QUERY SELECT d.deposit_id,r.revision_no,d.registered_at,r.recorded_at,r.label,r.revision_note
    FROM public.dot_private_project_deposits d JOIN public.dot_private_project_revisions r USING (deposit_id)
    WHERE d.author_id=v_author AND d.deposit_id=p_deposit ORDER BY r.revision_no;
END $$;

CREATE FUNCTION public.biomedapp_fixture_project_revise(p_deposit uuid,p_request uuid,p_expected integer,p_label text,p_note text DEFAULT '')
RETURNS TABLE(deposit_id uuid,revision_no integer,registered_at timestamptz,recorded_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_author uuid := public.dot_private_project_fixture_author();
DECLARE v_deposit public.dot_private_project_deposits%ROWTYPE;
DECLARE v_revision public.dot_private_project_revisions%ROWTYPE;
DECLARE v_current integer;
BEGIN
  IF p_request IS NULL OR p_deposit IS NULL OR p_expected IS NULL OR p_expected<1
      OR p_label IS NULL OR char_length(btrim(p_label)) NOT BETWEEN 1 AND 160
      OR p_note IS NULL OR char_length(p_note)>1000 THEN
    RAISE EXCEPTION 'Valid deposit, request and revision metadata required' USING ERRCODE='22023';
  END IF;
  SELECT d.* INTO v_deposit FROM public.dot_private_project_deposits d
    WHERE d.author_id=v_author AND d.deposit_id=p_deposit FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT r.* INTO v_revision FROM public.dot_private_project_revisions r
    WHERE r.deposit_id=v_deposit.deposit_id AND r.request_id=p_request;
  IF FOUND THEN
    IF (v_revision.revision_no-1)<>p_expected OR v_revision.label<>btrim(p_label) OR v_revision.revision_note<>p_note THEN
      RAISE EXCEPTION 'Request already recorded with different metadata' USING ERRCODE='22023';
    END IF;
  ELSE
    SELECT max(r.revision_no) INTO v_current FROM public.dot_private_project_revisions r
      WHERE r.deposit_id=v_deposit.deposit_id;
    IF v_current<>p_expected THEN
      RAISE EXCEPTION 'Revision changed; reread before retrying' USING ERRCODE='55000';
    END IF;
    INSERT INTO public.dot_private_project_revisions AS r(deposit_id,revision_no,request_id,label,revision_note)
    VALUES (v_deposit.deposit_id,v_current+1,p_request,btrim(p_label),p_note) RETURNING r.* INTO v_revision;
  END IF;
  RETURN QUERY SELECT v_deposit.deposit_id,v_revision.revision_no,v_deposit.registered_at,v_revision.recorded_at;
END $$;

REVOKE ALL ON FUNCTION public.dot_private_project_fixture_author(),
  public.biomedapp_fixture_project_register(uuid,text,text), public.biomedapp_fixture_project_read(uuid),
  public.biomedapp_fixture_project_revise(uuid,uuid,integer,text,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_project_register(uuid,text,text),
  public.biomedapp_fixture_project_read(uuid), public.biomedapp_fixture_project_revise(uuid,uuid,integer,text,text)
  TO authenticated;
COMMIT;
