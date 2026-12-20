-- Deliberately separate, optional fictional acknowledgement prototype.
-- Apply only to an isolated, ready dot-supabase-legacy fixture. Not a production migration.
BEGIN;

DO $$
BEGIN
  IF to_regclass('public.dot_supabase_fixture_guard') IS NULL THEN
    RAISE EXCEPTION 'A disposable BIOMEDAPP fixture is required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.dot_supabase_fixture_guard WHERE marker='biomedapp-dot-fictional-local-v1' AND ready
  ) OR (SELECT count(*) FROM auth.users) <> 2
  OR (SELECT count(*) FROM auth.users WHERE email IN
      ('dot-owner@example.invalid', 'dot-student@university.invalid') AND email_confirmed_at IS NOT NULL) <> 2
  THEN RAISE EXCEPTION 'A ready fixture with only the two confirmed fictional accounts is required'; END IF;
END;
$$;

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
    SELECT 1 FROM auth.users WHERE id=actor AND email='dot-owner@example.invalid' AND email_confirmed_at IS NOT NULL
  ) OR NOT EXISTS (
    SELECT 1 FROM public.dot_supabase_fixture_guard WHERE marker='biomedapp-dot-fictional-local-v1' AND ready
  ) THEN RAISE EXCEPTION 'This operation requires the canonical fictional fixture owner'; END IF;
  RETURN actor;
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_ack_owner() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_issue_fixture_acknowledgement(p_recipient_id uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE actor uuid:=public.biomedapp_fixture_ack_owner();
        record public.biomedapp_fixture_acknowledgements%ROWTYPE;
BEGIN
  IF length(trim(coalesce(p_reason,''))) NOT BETWEEN 1 AND 240 THEN RAISE EXCEPTION 'A fixture reason is required'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users u JOIN public.profiles p ON p.id=u.id
    WHERE u.id=p_recipient_id AND u.id<>actor AND u.email='dot-student@university.invalid'
      AND u.email_confirmed_at IS NOT NULL AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Select the confirmed active fictional recipient'; END IF;

  INSERT INTO public.biomedapp_fixture_acknowledgements(recipient_id,issued_by,issue_reason)
  VALUES(p_recipient_id,actor,trim(p_reason))
  ON CONFLICT(kind,recipient_id) DO NOTHING
  RETURNING * INTO record;
  IF NOT FOUND THEN
    SELECT * INTO STRICT record FROM public.biomedapp_fixture_acknowledgements
    WHERE kind='fixture_manual_acknowledgement' AND recipient_id=p_recipient_id;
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
      AND EXISTS (SELECT 1 FROM public.dot_supabase_fixture_guard WHERE marker='biomedapp-dot-fictional-local-v1' AND ready)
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

REVOKE ALL ON FUNCTION public.biomedapp_issue_fixture_acknowledgement(uuid,text),
  public.biomedapp_verify_fixture_acknowledgement(uuid),
  public.biomedapp_admin_fixture_acknowledgement(uuid),
  public.biomedapp_revoke_fixture_acknowledgement(uuid,text)
FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_issue_fixture_acknowledgement(uuid,text),
  public.biomedapp_admin_fixture_acknowledgement(uuid),
  public.biomedapp_revoke_fixture_acknowledgement(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_verify_fixture_acknowledgement(uuid) TO anon,authenticated;

COMMIT;
