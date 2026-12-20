-- Hosted test only. Independently verify Dashboard project rmbdcngpkpytlkegwnpr.
-- Paste whole script only in the verified biomedapp_test SQL Editor. Do not use on main/production.
BEGIN;
DO $preflight$
BEGIN
  IF (SELECT count(*) FROM auth.users) <> 2 OR
     (SELECT count(*) FROM auth.users WHERE email_confirmed_at IS NOT NULL AND
        email IN ('dot-owner@example.invalid','dot-student@university.invalid')) <> 2 OR
     (SELECT count(DISTINCT email) FROM auth.users) <> 2 THEN
    RAISE EXCEPTION 'BIOMEDAPP_TEST_FIXTURE_MISMATCH';
  END IF;
  IF NOT EXISTS (
    SELECT FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_language l ON l.oid=p.prolang
    WHERE p.oid=to_regprocedure('public.biomedapp_is_current_user_owner()')
      AND p.prosecdef AND p.provolatile='s' AND l.lanname='sql' AND p.prorettype='boolean'::regtype
      AND p.proconfig=ARRAY['search_path=pg_catalog, public, auth']
      AND regexp_replace(p.prosrc,'[[:space:]]+','','g')=
          regexp_replace($expected$
  SELECT auth.uid() = (
    SELECT nullif(setting_value, '')::uuid FROM public.biomedapp_security_settings
    WHERE setting_key = 'canonical_owner_id'
  ) AND EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'owner' AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  );
$expected$,'[[:space:]]+','','g')
  ) THEN RAISE EXCEPTION 'BIOMEDAPP_TEST_OWNER_HELPER_MISMATCH'; END IF;
  IF EXISTS (SELECT FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('biomedapp_hosted_fixture_scope','dot_private_project_deposits','dot_private_project_revisions','biomedapp_fixture_acknowledgements'))
  OR EXISTS (SELECT FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('biomedapp_hosted_fixture_ready','dot_private_project_fixture_author','biomedapp_fixture_project_register','biomedapp_fixture_project_read','biomedapp_fixture_project_revise','biomedapp_fixture_ack_owner','biomedapp_issue_fixture_acknowledgement','biomedapp_verify_fixture_acknowledgement','biomedapp_admin_fixture_acknowledgement','biomedapp_revoke_fixture_acknowledgement','biomedapp_fixture_integration_capabilities'))
  THEN RAISE EXCEPTION 'BIOMEDAPP_TEST_ALREADY_INSTALLED_OR_CONFLICT'; END IF;
END
$preflight$;
CREATE TABLE public.biomedapp_hosted_fixture_scope (
  singleton boolean PRIMARY KEY CHECK (singleton),
  owner_id uuid NOT NULL REFERENCES auth.users(id),
  author_id uuid NOT NULL REFERENCES auth.users(id),
  CHECK (owner_id<>author_id)
);
ALTER TABLE public.biomedapp_hosted_fixture_scope ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.biomedapp_hosted_fixture_scope FROM PUBLIC,anon,authenticated,service_role;
INSERT INTO public.biomedapp_hosted_fixture_scope
SELECT true,
  (SELECT id FROM auth.users WHERE email='dot-owner@example.invalid' AND email_confirmed_at IS NOT NULL),
  (SELECT id FROM auth.users WHERE email='dot-student@university.invalid' AND email_confirmed_at IS NOT NULL);
CREATE FUNCTION public.biomedapp_hosted_fixture_ready() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT (SELECT count(*) FROM auth.users)=2
    AND (SELECT count(*) FROM public.profiles)=2
    AND EXISTS (
      SELECT FROM public.biomedapp_hosted_fixture_scope f
      JOIN auth.users ou ON ou.id=f.owner_id AND ou.email_confirmed_at IS NOT NULL
      JOIN auth.users au ON au.id=f.author_id AND au.email_confirmed_at IS NOT NULL
      JOIN public.profiles op ON op.id=f.owner_id AND op.role='owner' AND op.is_active AND NOT op.is_suspended
      JOIN public.profiles ap ON ap.id=f.author_id AND ap.role='student' AND ap.is_active AND NOT ap.is_suspended
      JOIN public.biomedapp_security_settings s ON s.setting_key='canonical_owner_id' AND s.setting_value=f.owner_id::text
    )
    AND EXISTS (SELECT FROM pg_catalog.pg_class c WHERE c.oid='public.profiles'::regclass AND c.relrowsecurity)
    AND EXISTS (
      SELECT FROM pg_catalog.pg_trigger t WHERE t.tgrelid='public.profiles'::regclass
      AND t.tgfoid='public.biomedapp_guard_canonical_owner_profile()'::regprocedure AND t.tgenabled IN ('O','A')
    );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_hosted_fixture_ready() FROM PUBLIC,anon,authenticated,service_role;
DO $$ BEGIN
  IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Requires the ready disposable BIOMEDAPP fixture and exact attested UUIDs';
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
  IF v_uid IS NULL OR NOT public.biomedapp_hosted_fixture_ready() OR (SELECT count(*) FROM auth.users) <> 2 OR NOT EXISTS (
    SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id=u.id
    WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL AND p.is_active AND NOT p.is_suspended
    AND (u.id=(SELECT author_id FROM public.biomedapp_hosted_fixture_scope) OR
        (u.id=(SELECT owner_id FROM public.biomedapp_hosted_fixture_scope) AND public.biomedapp_is_current_user_owner()))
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
CREATE TABLE public.biomedapp_fixture_acknowledgements (
  serial uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
  kind text NOT NULL DEFAULT 'fixture_manual_acknowledgement' CHECK(kind='fixture_manual_acknowledgement'),
  recipient_id uuid NOT NULL,
  issued_by uuid NOT NULL,
  issue_reason text NOT NULL CHECK(length(btrim(issue_reason)) BETWEEN 1 AND 240),
  issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  revoked_by uuid,
  revoke_reason text,
  revoked_at timestamptz,
  UNIQUE(kind,recipient_id),
  CHECK((revoked_at IS NULL AND revoked_by IS NULL AND revoke_reason IS NULL)
     OR (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revoke_reason IS NOT NULL
         AND length(btrim(revoke_reason)) BETWEEN 1 AND 240))
);
ALTER TABLE public.biomedapp_fixture_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.biomedapp_fixture_acknowledgements FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_fixture_ack_owner()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid:=auth.uid();
BEGIN
  IF actor IS NULL OR public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE OR NOT EXISTS (
    SELECT 1 FROM auth.users WHERE id=actor AND id=(SELECT owner_id FROM public.biomedapp_hosted_fixture_scope) AND email_confirmed_at IS NOT NULL
  ) OR NOT public.biomedapp_hosted_fixture_ready() THEN RAISE EXCEPTION 'This operation requires the canonical fictional fixture owner'; END IF;
  RETURN actor;
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_ack_owner() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_issue_fixture_acknowledgement(p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid:=public.biomedapp_fixture_ack_owner();
        p_recipient uuid := (SELECT author_id FROM public.biomedapp_hosted_fixture_scope);
        record public.biomedapp_fixture_acknowledgements%ROWTYPE;
BEGIN
  IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'A fixture reason is required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id=u.id
    WHERE u.id=p_recipient AND u.id<>actor AND u.id=(SELECT author_id FROM public.biomedapp_hosted_fixture_scope)
      AND u.email_confirmed_at IS NOT NULL AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Select the confirmed active fictional recipient'; END IF;

  INSERT INTO public.biomedapp_fixture_acknowledgements(recipient_id,issued_by,issue_reason)
  VALUES(p_recipient,actor,trim(p_reason))
  ON CONFLICT(kind,recipient_id) DO NOTHING
  RETURNING * INTO record;
  IF NOT FOUND THEN
    SELECT * INTO STRICT record FROM public.biomedapp_fixture_acknowledgements
    WHERE kind='fixture_manual_acknowledgement' AND recipient_id=p_recipient;
  END IF;

  RETURN jsonb_build_object('serial',record.serial,'status',CASE WHEN record.revoked_at IS NULL THEN 'active' ELSE 'revoked' END);
END;
$$;

CREATE FUNCTION public.biomedapp_verify_fixture_acknowledgement(p_serial uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce((
    SELECT jsonb_build_object('kind',a.kind,'status',CASE WHEN a.revoked_at IS NULL THEN 'active' ELSE 'revoked' END)
    FROM public.biomedapp_fixture_acknowledgements a
    WHERE a.serial=p_serial
      AND public.biomedapp_hosted_fixture_ready()
  ),jsonb_build_object('status','unknown'));
$$;

CREATE FUNCTION public.biomedapp_admin_fixture_acknowledgement(p_serial uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE record public.biomedapp_fixture_acknowledgements%ROWTYPE;
BEGIN
  PERFORM public.biomedapp_fixture_ack_owner();
  SELECT * INTO STRICT record FROM public.biomedapp_fixture_acknowledgements WHERE serial=p_serial;
  RETURN to_jsonb(record);
END;
$$;

CREATE FUNCTION public.biomedapp_revoke_fixture_acknowledgement(p_serial uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid:=public.biomedapp_fixture_ack_owner();
        record public.biomedapp_fixture_acknowledgements%ROWTYPE;
BEGIN
  IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'A fixture revocation reason is required'; END IF;
  UPDATE public.biomedapp_fixture_acknowledgements SET
    revoked_at=greatest(clock_timestamp(),issued_at),revoked_by=actor,revoke_reason=trim(p_reason)
  WHERE serial=p_serial AND revoked_at IS NULL
  RETURNING * INTO record;
  IF NOT FOUND THEN
    SELECT * INTO STRICT record FROM public.biomedapp_fixture_acknowledgements WHERE serial=p_serial;
  END IF;
  RETURN jsonb_build_object('serial',record.serial,'status','revoked');
END;
$$;

REVOKE ALL ON FUNCTION public.biomedapp_issue_fixture_acknowledgement(text),
  public.biomedapp_verify_fixture_acknowledgement(uuid),
  public.biomedapp_admin_fixture_acknowledgement(uuid),
  public.biomedapp_revoke_fixture_acknowledgement(uuid,text)
FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_issue_fixture_acknowledgement(text),
  public.biomedapp_admin_fixture_acknowledgement(uuid),
  public.biomedapp_revoke_fixture_acknowledgement(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_verify_fixture_acknowledgement(uuid) TO anon,authenticated;

CREATE FUNCTION public.biomedapp_fixture_integration_capabilities() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  PERFORM public.dot_private_project_fixture_author();
  RETURN jsonb_build_object('fixture_version','biomedapp-hosted-fixture-v1','project_deposits',true,'manual_acknowledgements',true);
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_integration_capabilities() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_integration_capabilities() TO authenticated;
COMMIT;

SELECT 'BIOMEDAPP_TEST_RECORDS_SQL_INSTALLED' AS result,
    to_regprocedure('public.biomedapp_fixture_integration_capabilities()') IS NOT NULL AS marker_rpc_present;
