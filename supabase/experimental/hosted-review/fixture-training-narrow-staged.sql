-- OPTIONAL dedicated two-account classroom adapter. Never apply to production.
-- Existing Phase 3 receipt and manual acknowledgements are not changed.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
    OR to_regprocedure('public.dot_private_project_fixture_author()') IS NULL
    OR to_regprocedure('public.biomedapp_fixture_classroom(jsonb)') IS NULL
    OR to_regclass('biomed_fixture_classroom.rooms') IS NULL
    OR to_regclass('biomed_fixture_classroom.members') IS NULL
    OR to_regclass('biomed_fixture_classroom.tasks') IS NULL
    OR to_regclass('biomed_fixture_classroom.answers') IS NULL THEN
  RAISE EXCEPTION 'Scoped fictional narrow classroom must be installed first';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR NOT EXISTS(
  SELECT FROM public.biomedapp_hosted_fixture_scope f
  JOIN auth.users o ON o.id=f.owner_id AND o.email='dot-owner@example.invalid' AND o.email_confirmed_at IS NOT NULL
  JOIN auth.users s ON s.id=f.author_id AND s.email='dot-student@university.invalid' AND s.email_confirmed_at IS NOT NULL
  WHERE f.singleton
 ) THEN RAISE EXCEPTION 'Scoped fictional narrow training fixture mismatch'; END IF;
END $$;
CREATE TABLE biomed_fixture_classroom.training_rules(
 task uuid PRIMARY KEY REFERENCES biomed_fixture_classroom.tasks(id),
 min_grade smallint NOT NULL CHECK(min_grade BETWEEN 1 AND 100),
 active boolean NOT NULL
);
CREATE TABLE biomed_fixture_classroom.training_receipts(
 task uuid NOT NULL REFERENCES biomed_fixture_classroom.training_rules(task),
 recipient uuid NOT NULL REFERENCES public.profiles(id),
 answer uuid NOT NULL REFERENCES biomed_fixture_classroom.answers(id),
 serial uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(task,recipient)
);
CREATE TABLE biomed_fixture_classroom.training_revocations(
 serial uuid PRIMARY KEY REFERENCES biomed_fixture_classroom.training_receipts(serial),
 actor uuid NOT NULL REFERENCES public.profiles(id),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 240),
 revoked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE biomed_fixture_classroom.training_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomed_fixture_classroom.training_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomed_fixture_classroom.training_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON biomed_fixture_classroom.training_rules,biomed_fixture_classroom.training_receipts,
 biomed_fixture_classroom.training_revocations FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION biomed_fixture_classroom.training_owner() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v uuid:=public.dot_private_project_fixture_author();
BEGIN
 IF public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE
    OR NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton AND f.owner_id=v)
 THEN RAISE EXCEPTION 'Canonical fictional owner required' USING ERRCODE='42501'; END IF;
 RETURN v;
END $$;
CREATE FUNCTION biomed_fixture_classroom.training_evidence(p_task uuid,p_student uuid)
RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT CASE WHEN r.active AND a.grade>=r.min_grade THEN a.id END
 FROM biomed_fixture_classroom.training_rules r JOIN biomed_fixture_classroom.tasks t ON t.id=r.task
 JOIN biomed_fixture_classroom.members m ON m.room=t.room AND m.student=p_student
 CROSS JOIN LATERAL (
   SELECT a.id,a.grade FROM biomed_fixture_classroom.answers a WHERE a.task=t.id AND a.student=p_student
   ORDER BY a.submitted_at DESC,a.id DESC LIMIT 1
 ) a WHERE r.task=p_task
$$;
REVOKE ALL ON FUNCTION biomed_fixture_classroom.training_owner(),biomed_fixture_classroom.training_evidence(uuid,uuid)
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_narrow_training_designate(p_task uuid,p_min_grade integer,p_active boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v uuid:=biomed_fixture_classroom.training_owner();
BEGIN
 IF p_min_grade IS NULL OR p_min_grade NOT BETWEEN 1 AND 100 OR p_active IS NULL
 THEN RAISE EXCEPTION 'Valid training designation required' USING ERRCODE='22023'; END IF;
 INSERT INTO biomed_fixture_classroom.training_rules(task,min_grade,active)
 SELECT t.id,p_min_grade,p_active FROM biomed_fixture_classroom.tasks t JOIN biomed_fixture_classroom.rooms r ON r.id=t.room
 WHERE t.id=p_task AND r.teacher=v
 ON CONFLICT(task) DO UPDATE SET min_grade=excluded.min_grade,active=excluded.active;
 RETURN FOUND;
END $$;

CREATE FUNCTION public.biomedapp_narrow_training_receipt(p_task uuid,p_issue boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v uuid:=public.dot_private_project_fixture_author();
DECLARE evidence uuid;
DECLARE saved biomed_fixture_classroom.training_receipts%ROWTYPE;
DECLARE withdrawn timestamptz;
BEGIN
 IF NOT EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton AND f.author_id=v)
 THEN RAISE EXCEPTION 'Fictional student required' USING ERRCODE='42501'; END IF;
 IF p_issue IS TRUE THEN PERFORM FROM biomed_fixture_classroom.training_rules WHERE task=p_task FOR SHARE; END IF;
 evidence:=biomed_fixture_classroom.training_evidence(p_task,v);
 SELECT * INTO saved FROM biomed_fixture_classroom.training_receipts WHERE task=p_task AND recipient=v;
 IF NOT FOUND THEN
  IF evidence IS NULL THEN RETURN jsonb_build_object('status','not_eligible'); END IF;
  IF p_issue IS DISTINCT FROM TRUE THEN RETURN jsonb_build_object('status','eligible'); END IF;
  INSERT INTO biomed_fixture_classroom.training_receipts(task,recipient,answer)
  VALUES(p_task,v,evidence) ON CONFLICT(task,recipient) DO NOTHING RETURNING * INTO saved;
  IF NOT FOUND THEN SELECT * INTO STRICT saved FROM biomed_fixture_classroom.training_receipts WHERE task=p_task AND recipient=v; END IF;
 END IF;
 SELECT r.revoked_at INTO withdrawn FROM biomed_fixture_classroom.training_revocations r WHERE r.serial=saved.serial;
 RETURN jsonb_build_object('serial',saved.serial,'issued_at',saved.issued_at,'revoked_at',withdrawn,
  'status',CASE WHEN withdrawn IS NOT NULL THEN 'revoked' WHEN saved.answer=evidence THEN 'active' ELSE 'evidence_changed' END);
END $$;

CREATE FUNCTION public.biomedapp_narrow_training_revoke(p_serial uuid,p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v uuid:=biomed_fixture_classroom.training_owner();
DECLARE event biomed_fixture_classroom.training_revocations%ROWTYPE;
BEGIN
 IF p_reason IS NULL OR p_reason NOT IN ('record_error','duplicate','test_cleanup')
 THEN RAISE EXCEPTION 'A fictional revocation reason is required' USING ERRCODE='22023'; END IF;
 INSERT INTO biomed_fixture_classroom.training_revocations(serial,actor,reason)
 SELECT x.serial,v,btrim(p_reason)
 FROM biomed_fixture_classroom.training_receipts x JOIN biomed_fixture_classroom.tasks t ON t.id=x.task
 JOIN biomed_fixture_classroom.rooms r ON r.id=t.room WHERE x.serial=p_serial AND r.teacher=v
 ON CONFLICT(serial) DO NOTHING RETURNING * INTO event;
 IF NOT FOUND THEN
  SELECT y.* INTO event FROM biomed_fixture_classroom.training_revocations y
  JOIN biomed_fixture_classroom.training_receipts x ON x.serial=y.serial JOIN biomed_fixture_classroom.tasks t ON t.id=x.task
  JOIN biomed_fixture_classroom.rooms r ON r.id=t.room WHERE y.serial=p_serial AND r.teacher=v;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF event.reason<>btrim(p_reason) THEN RAISE EXCEPTION 'Receipt already revoked with a different recorded reason' USING ERRCODE='22023'; END IF;
 END IF;
 RETURN jsonb_build_object('serial',event.serial,'status','revoked','revoked_at',event.revoked_at);
END $$;
CREATE FUNCTION public.biomedapp_narrow_training_verify(p_serial uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v uuid:=public.dot_private_project_fixture_author(); out_row jsonb;
BEGIN
 SELECT jsonb_build_object('serial',x.serial,'issued_at',x.issued_at,
  'status',CASE WHEN rv.serial IS NOT NULL THEN 'revoked'
   WHEN x.answer=biomed_fixture_classroom.training_evidence(x.task,x.recipient) THEN 'active'
   ELSE 'evidence_changed' END)
 INTO out_row
 FROM biomed_fixture_classroom.training_receipts x
 JOIN biomed_fixture_classroom.tasks t ON t.id=x.task
 JOIN biomed_fixture_classroom.rooms r ON r.id=t.room
 LEFT JOIN biomed_fixture_classroom.training_revocations rv ON rv.serial=x.serial
 WHERE x.serial=p_serial AND (x.recipient=v OR (r.teacher=v AND public.biomedapp_is_current_user_owner() IS TRUE));
 RETURN coalesce(out_row,jsonb_build_object('status','not_found'));
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_narrow_training_verify(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_narrow_training_verify(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.biomedapp_narrow_training_designate(uuid,integer,boolean),public.biomedapp_narrow_training_receipt(uuid,boolean),public.biomedapp_narrow_training_revoke(uuid,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_narrow_training_designate(uuid,integer,boolean),public.biomedapp_narrow_training_receipt(uuid,boolean),public.biomedapp_narrow_training_revoke(uuid,text)
 TO authenticated;
COMMIT;
