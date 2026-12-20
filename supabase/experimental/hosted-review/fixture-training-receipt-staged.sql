-- Experimental only. Requires isolated fictional hosted-style fixture AND Phase 3 classrooms.
-- Manual fixture acknowledgements are deliberately untouched.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
    OR to_regclass('biomed_internal.tasks') IS NULL OR to_regclass('biomed_internal.answers') IS NULL
    OR to_regclass('biomed_internal.enrolled') IS NULL THEN
  RAISE EXCEPTION 'Training receipt requires the scoped fixture and classroom schema';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE THEN
  RAISE EXCEPTION 'Training receipt fixture not ready';
 END IF;
END $$;
CREATE TABLE biomed_internal.fixture_training_rules(
 task uuid PRIMARY KEY REFERENCES biomed_internal.tasks(id),
 min_grade integer NOT NULL CHECK(min_grade BETWEEN 1 AND 100),
 active boolean NOT NULL
);
CREATE TABLE biomed_internal.fixture_training_receipts(
 task uuid NOT NULL REFERENCES biomed_internal.fixture_training_rules(task),
 recipient uuid NOT NULL REFERENCES public.profiles(id),
 answer uuid NOT NULL REFERENCES biomed_internal.answers(id),
 serial uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(task,recipient)
);
CREATE TABLE biomed_internal.fixture_training_revocations(
 serial uuid PRIMARY KEY REFERENCES biomed_internal.fixture_training_receipts(serial),
 revoked_by uuid NOT NULL REFERENCES public.profiles(id),
 reason text NOT NULL CHECK(reason IN ('record_error','duplicate','test_cleanup')),
 revoked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE biomed_internal.fixture_training_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON biomed_internal.fixture_training_revocations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION biomed_internal.fixture_training_state(p_serial uuid,p_answer uuid,p_current uuid)
RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN EXISTS(SELECT FROM biomed_internal.fixture_training_revocations r WHERE r.serial=p_serial)
    THEN 'revoked' WHEN p_answer=p_current THEN 'active' ELSE 'evidence_changed' END
$$;
REVOKE ALL ON FUNCTION biomed_internal.fixture_training_state(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE biomed_internal.fixture_training_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomed_internal.fixture_training_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON biomed_internal.fixture_training_rules,biomed_internal.fixture_training_receipts FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_fixture_training_designate(p_task uuid,p_min_grade integer,p_active boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE
   OR public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE
   OR NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope WHERE owner_id=auth.uid())
 THEN RAISE EXCEPTION 'Canonical fictional owner required' USING ERRCODE='42501'; END IF;
 INSERT INTO biomed_internal.fixture_training_rules(task,min_grade,active)
 VALUES(p_task,p_min_grade,p_active) ON CONFLICT(task) DO UPDATE
   SET min_grade=excluded.min_grade,active=excluded.active;
 RETURN true;
END $$;

CREATE FUNCTION biomed_internal.fixture_training_current_evidence(p_task uuid,p_student uuid)
RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN r.active AND a.grade>=r.min_grade THEN a.id END
 FROM biomed_internal.fixture_training_rules r JOIN biomed_internal.tasks t ON t.id=r.task
 JOIN biomed_internal.enrolled e ON e.room=t.room AND e.student=p_student
 CROSS JOIN LATERAL (
  SELECT s.id,s.grade FROM biomed_internal.answers s WHERE s.task=t.id AND s.student=p_student
  ORDER BY s.submitted DESC,s.id DESC LIMIT 1
 ) a
 WHERE r.task=p_task
$$;
REVOKE ALL ON FUNCTION biomed_internal.fixture_training_current_evidence(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_fixture_training_receipt(p_task uuid,p_issue boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); evidence uuid; saved biomed_internal.fixture_training_receipts%ROWTYPE;
BEGIN
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR
    NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope WHERE author_id=who)
 THEN RAISE EXCEPTION 'Fictional student required' USING ERRCODE='42501'; END IF;
 IF p_issue IS TRUE THEN
  PERFORM FROM biomed_internal.fixture_training_rules WHERE task=p_task FOR SHARE;
 END IF;
 evidence:=biomed_internal.fixture_training_current_evidence(p_task,who);
 SELECT * INTO saved FROM biomed_internal.fixture_training_receipts WHERE task=p_task AND recipient=who;
 IF FOUND THEN
  RETURN jsonb_build_object('serial',saved.serial,'issued_at',saved.issued_at,
    'status',biomed_internal.fixture_training_state(saved.serial,saved.answer,evidence));
 END IF;
 IF evidence IS NULL THEN RETURN jsonb_build_object('status','not_eligible'); END IF;
 IF p_issue IS DISTINCT FROM TRUE THEN RETURN jsonb_build_object('status','eligible'); END IF;
 INSERT INTO biomed_internal.fixture_training_receipts(task,recipient,answer) VALUES(p_task,who,evidence)
 ON CONFLICT(task,recipient) DO NOTHING RETURNING * INTO saved;
 IF NOT FOUND THEN
  SELECT * INTO STRICT saved FROM biomed_internal.fixture_training_receipts WHERE task=p_task AND recipient=who;
 END IF;
 RETURN jsonb_build_object('serial',saved.serial,'issued_at',saved.issued_at,
   'status',biomed_internal.fixture_training_state(saved.serial,saved.answer,evidence));
END $$;
-- Test-only verification. Guessed or foreign IDs never reveal the recipient, grade, or task.
CREATE FUNCTION public.biomedapp_fixture_training_verify(p_serial uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); rec biomed_internal.fixture_training_receipts%ROWTYPE; is_owner boolean;
BEGIN
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE THEN
  RAISE EXCEPTION 'Scoped fictional fixture required' USING ERRCODE='42501'; END IF;
 SELECT public.biomedapp_is_current_user_owner() IS TRUE
  AND EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope WHERE owner_id=who) INTO is_owner;
 IF NOT is_owner AND NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope WHERE author_id=who) THEN
  RAISE EXCEPTION 'Fictional participant required' USING ERRCODE='42501'; END IF;
 SELECT * INTO rec FROM biomed_internal.fixture_training_receipts
  WHERE serial=p_serial AND (is_owner OR recipient=who);
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
 RETURN jsonb_build_object('serial',rec.serial,'issued_at',rec.issued_at,
  'status',biomed_internal.fixture_training_state(rec.serial,rec.answer,
       biomed_internal.fixture_training_current_evidence(rec.task,rec.recipient)));
END $$;

CREATE FUNCTION public.biomedapp_fixture_training_revoke(p_serial uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid(); saved biomed_internal.fixture_training_revocations%ROWTYPE;
BEGIN
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE
    OR public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE
    OR NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope WHERE owner_id=who) THEN
  RAISE EXCEPTION 'Canonical fictional owner required' USING ERRCODE='42501'; END IF;
 IF p_reason IS NULL OR p_reason NOT IN ('record_error','duplicate','test_cleanup') THEN
  RAISE EXCEPTION 'Choose a defined test revocation reason' USING ERRCODE='22023'; END IF;
 PERFORM FROM biomed_internal.fixture_training_receipts WHERE serial=p_serial;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','not_found'); END IF;
 INSERT INTO biomed_internal.fixture_training_revocations(serial,revoked_by,reason)
 VALUES(p_serial,who,p_reason) ON CONFLICT(serial) DO NOTHING RETURNING * INTO saved;
 IF NOT FOUND THEN
  SELECT * INTO STRICT saved FROM biomed_internal.fixture_training_revocations WHERE serial=p_serial;
  IF saved.reason<>p_reason THEN
   RAISE EXCEPTION 'Revocation already recorded with a different reason' USING ERRCODE='22023'; END IF;
 END IF;
 RETURN jsonb_build_object('serial',saved.serial,'status','revoked','revoked_at',saved.revoked_at);
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_training_verify(uuid),public.biomedapp_fixture_training_revoke(uuid,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_training_verify(uuid),public.biomedapp_fixture_training_revoke(uuid,text)
  TO authenticated;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_training_designate(uuid,integer,boolean),public.biomedapp_fixture_training_receipt(uuid,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_training_designate(uuid,integer,boolean),public.biomedapp_fixture_training_receipt(uuid,boolean)
 TO authenticated;
COMMIT;
