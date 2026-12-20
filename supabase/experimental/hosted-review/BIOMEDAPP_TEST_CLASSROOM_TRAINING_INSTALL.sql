-- BIOMEDAPP test-only rmbdcngpkpytlkegwnpr: additive classroom and training exercise.
-- Execute once, entire script, only after independently verifying the dashboard project.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='45s';
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
 OR to_regclass('public.biomedapp_hosted_fixture_scope') IS NULL
 OR to_regprocedure('public.dot_private_project_fixture_author()') IS NULL
 THEN RAISE EXCEPTION 'Scoped fictional test records must be installed first'; END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR NOT EXISTS(
  SELECT FROM public.biomedapp_hosted_fixture_scope f
  JOIN auth.users o ON o.id=f.owner_id AND o.email='dot-owner@example.invalid' AND o.email_confirmed_at IS NOT NULL
  JOIN auth.users s ON s.id=f.author_id AND s.email='dot-student@university.invalid' AND s.email_confirmed_at IS NOT NULL
  WHERE f.singleton) THEN RAISE EXCEPTION 'Fictional classroom fixture mismatch'; END IF;
END $$;
CREATE SCHEMA biomed_fixture_classroom;
REVOKE ALL ON SCHEMA biomed_fixture_classroom FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE biomed_fixture_classroom.rooms(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),teacher uuid NOT NULL REFERENCES public.profiles(id),request_id uuid NOT NULL,
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 140),
 invitation uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),UNIQUE(teacher,request_id));
CREATE TABLE biomed_fixture_classroom.members(
 room uuid REFERENCES biomed_fixture_classroom.rooms(id),student uuid REFERENCES public.profiles(id),PRIMARY KEY(room,student));
CREATE TABLE biomed_fixture_classroom.tasks(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),room uuid NOT NULL REFERENCES biomed_fixture_classroom.rooms(id),request_id uuid NOT NULL,
 label text NOT NULL CHECK(char_length(label) BETWEEN 2 AND 600),due timestamptz NOT NULL,UNIQUE(room,request_id));
CREATE TABLE biomed_fixture_classroom.answers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),task uuid NOT NULL REFERENCES biomed_fixture_classroom.tasks(id),
 student uuid NOT NULL REFERENCES public.profiles(id),request_id uuid NOT NULL,
 answer text NOT NULL CHECK(char_length(answer) BETWEEN 2 AND 2000),submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 grade integer CHECK(grade BETWEEN 0 AND 100),feedback text CHECK(char_length(feedback)<=500),UNIQUE(task,student,request_id));
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['rooms','members','tasks','answers'] LOOP
 EXECUTE format('ALTER TABLE biomed_fixture_classroom.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON TABLE biomed_fixture_classroom.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
END $$;
CREATE FUNCTION public.biomedapp_fixture_classroom(cmd jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_actor uuid:=public.dot_private_project_fixture_author();
DECLARE v_teacher boolean; v_student boolean; v_op text; v_ref uuid; v_req uuid; v_text text; v_due timestamptz; v_mark integer; v_out jsonb;
DECLARE v_room biomed_fixture_classroom.rooms%ROWTYPE; v_task biomed_fixture_classroom.tasks%ROWTYPE; v_ans biomed_fixture_classroom.answers%ROWTYPE;
BEGIN
 SELECT f.owner_id=v_actor AND public.biomedapp_is_current_user_owner() IS TRUE,f.author_id=v_actor
 INTO STRICT v_teacher,v_student FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton;
 IF NOT (v_teacher OR v_student) OR jsonb_typeof(cmd) IS DISTINCT FROM 'object' OR octet_length(cmd::text)>10000
 THEN RAISE EXCEPTION 'Fictional classroom session and input required' USING ERRCODE='42501'; END IF;
 v_op:=cmd->>'op';v_ref:=(cmd->>'id')::uuid;v_req:=(cmd->>'request_id')::uuid;v_text:=btrim(cmd->>'text');
 IF (v_op IN ('create','task','grade') AND NOT v_teacher) OR (v_op IN ('join','submit') AND NOT v_student)
 THEN RAISE EXCEPTION 'Fictional classroom action unavailable for this account' USING ERRCODE='42501'; END IF;
 IF v_op IN ('create','task','submit') AND v_req IS NULL THEN RAISE EXCEPTION 'A request ID is required' USING ERRCODE='22023'; END IF;
 IF v_op='create' THEN
  INSERT INTO biomed_fixture_classroom.rooms(teacher,request_id,title) VALUES(v_actor,v_req,v_text)
   ON CONFLICT(teacher,request_id) DO NOTHING RETURNING * INTO v_room;
  IF NOT FOUND THEN SELECT * INTO STRICT v_room FROM biomed_fixture_classroom.rooms WHERE teacher=v_actor AND request_id=v_req; END IF;
  IF v_room.title IS DISTINCT FROM v_text THEN RAISE EXCEPTION 'Request already saved with different title'; END IF;
  RETURN jsonb_build_object('id',v_room.id,'invitation',v_room.invitation);
 ELSIF v_op='join' THEN
  SELECT * INTO v_room FROM biomed_fixture_classroom.rooms WHERE invitation=v_ref FOR SHARE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  INSERT INTO biomed_fixture_classroom.members VALUES(v_room.id,v_actor) ON CONFLICT(room,student) DO NOTHING;
  RETURN jsonb_build_object('id',v_room.id);
 ELSIF v_op='list' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'invitation',CASE WHEN v_teacher THEN r.invitation END)
   ORDER BY r.created_at,r.id),'[]') INTO v_out FROM biomed_fixture_classroom.rooms r
  WHERE (v_teacher AND r.teacher=v_actor) OR EXISTS(SELECT FROM biomed_fixture_classroom.members m WHERE m.room=r.id AND m.student=v_actor);
  RETURN v_out;
 ELSIF v_op IN ('task','read') THEN
  SELECT * INTO v_room FROM biomed_fixture_classroom.rooms r WHERE r.id=v_ref AND
   ((v_teacher AND r.teacher=v_actor) OR EXISTS(SELECT FROM biomed_fixture_classroom.members m WHERE m.room=r.id AND m.student=v_actor));
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_op='task' THEN
   v_due:=(cmd->>'due')::timestamptz;
   SELECT * INTO v_task FROM biomed_fixture_classroom.tasks WHERE room=v_room.id AND request_id=v_req;
   IF NOT FOUND THEN
    IF v_due IS NULL OR v_due<=clock_timestamp() THEN RAISE EXCEPTION 'Future task deadline required'; END IF;
    INSERT INTO biomed_fixture_classroom.tasks(room,request_id,label,due) VALUES(v_room.id,v_req,v_text,v_due)
      ON CONFLICT(room,request_id) DO NOTHING RETURNING * INTO v_task;
    IF NOT FOUND THEN SELECT * INTO STRICT v_task FROM biomed_fixture_classroom.tasks WHERE room=v_room.id AND request_id=v_req; END IF;
   END IF;
   IF v_task.label IS DISTINCT FROM v_text OR v_task.due IS DISTINCT FROM v_due THEN RAISE EXCEPTION 'Request already saved with different task'; END IF;
   RETURN jsonb_build_object('id',v_task.id);
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'label',t.label,'due',t.due,'answers',(
   SELECT coalesce(jsonb_agg(jsonb_build_object('id',a.id,'text',a.answer,'submitted_at',a.submitted_at,'grade',a.grade,'feedback',a.feedback)
   ORDER BY a.submitted_at,a.id),'[]') FROM biomed_fixture_classroom.answers a WHERE a.task=t.id AND (v_teacher OR a.student=v_actor)))
   ORDER BY t.due,t.id),'[]') INTO v_out FROM biomed_fixture_classroom.tasks t WHERE t.room=v_room.id;
  RETURN jsonb_build_object('id',v_room.id,'title',v_room.title,'tasks',v_out);
 ELSIF v_op='submit' THEN
  SELECT t.* INTO v_task FROM biomed_fixture_classroom.tasks t JOIN biomed_fixture_classroom.members m ON m.room=t.room
  WHERE t.id=v_ref AND m.student=v_actor;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO v_ans FROM biomed_fixture_classroom.answers WHERE task=v_ref AND student=v_actor AND request_id=v_req;
  IF NOT FOUND THEN
   IF v_task.due<=clock_timestamp() THEN RAISE EXCEPTION 'Task is closed'; END IF;
   INSERT INTO biomed_fixture_classroom.answers(task,student,request_id,answer) VALUES(v_ref,v_actor,v_req,v_text)
    ON CONFLICT(task,student,request_id) DO NOTHING RETURNING * INTO v_ans;
   IF NOT FOUND THEN SELECT * INTO STRICT v_ans FROM biomed_fixture_classroom.answers WHERE task=v_ref AND student=v_actor AND request_id=v_req; END IF;
  END IF;
  IF v_ans.answer IS DISTINCT FROM v_text THEN RAISE EXCEPTION 'Request already saved with different answer'; END IF;
  RETURN jsonb_build_object('id',v_ans.id);
 ELSIF v_op='grade' THEN
  v_mark:=(cmd->>'grade')::int;
  IF v_mark IS NULL OR v_mark NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Grade from zero to 100 required'; END IF;
  UPDATE biomed_fixture_classroom.answers a SET grade=v_mark,feedback=coalesce(v_text,'')
   FROM biomed_fixture_classroom.tasks t JOIN biomed_fixture_classroom.rooms r ON r.id=t.room
   WHERE a.id=v_ref AND a.task=t.id AND r.teacher=v_actor RETURNING a.* INTO v_ans;
  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('id',v_ans.id);
 END IF;
 RAISE EXCEPTION 'Unsupported fictional classroom action' USING ERRCODE='22023';
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_classroom(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_classroom(jsonb) TO authenticated;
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

SAVEPOINT fixture_smoke;
DO $verify$
DECLARE o uuid; s uuid; room jsonb; task uuid; answer uuid; receipt jsonb; v jsonb;
DECLARE nil uuid:='00000000-0000-0000-0000-000000000000'; req uuid:=gen_random_uuid();
BEGIN
 SELECT owner_id,author_id INTO STRICT o,s FROM public.biomedapp_hosted_fixture_scope WHERE singleton;
 IF has_schema_privilege('authenticated','biomed_fixture_classroom','USAGE')
 OR has_function_privilege('anon','public.biomedapp_fixture_classroom(jsonb)','EXECUTE')
 OR has_function_privilege('anon','public.biomedapp_narrow_training_verify(uuid)','EXECUTE')
 THEN RAISE EXCEPTION 'Unexpected test privileges'; END IF;
 PERFORM set_config('request.jwt.claim.sub',o::text,true),set_config('request.jwt.claim.role','authenticated',true),
 set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','email','dot-owner@example.invalid')::text,true);
 IF auth.uid() IS DISTINCT FROM o OR public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE
 THEN RAISE EXCEPTION 'Owner session not confirmed'; END IF;
 room:=public.biomedapp_fixture_classroom(jsonb_build_object('op','create','text','Fictional classroom check','request_id',req));
 IF room->>'id' IS NULL OR room->>'invitation' IS NULL OR
 room IS DISTINCT FROM public.biomedapp_fixture_classroom(jsonb_build_object('op','create','text','Fictional classroom check','request_id',req))
 THEN RAISE EXCEPTION 'Create/retry mismatch'; END IF;
 task:=(public.biomedapp_fixture_classroom(jsonb_build_object('op','task','id',room->>'id','text','Explain a fictional reading','request_id',gen_random_uuid(),'due',clock_timestamp()+interval '2 days'))->>'id')::uuid;
 IF task IS NULL OR public.biomedapp_narrow_training_designate(task,80,true) IS DISTINCT FROM TRUE THEN RAISE EXCEPTION 'Owner could not designate test task'; END IF;
 PERFORM set_config('request.jwt.claim.sub',s::text,true),
 set_config('request.jwt.claims',jsonb_build_object('sub',s,'role','authenticated','email','dot-student@university.invalid')::text,true);
 IF auth.uid() IS DISTINCT FROM s OR public.biomedapp_fixture_classroom(jsonb_build_object('op','read','id',room->>'id')) IS NOT NULL
 OR public.biomedapp_narrow_training_verify(nil)->>'status' IS DISTINCT FROM 'not_found' THEN RAISE EXCEPTION 'Pre-join privacy not confirmed'; END IF;
 IF public.biomedapp_fixture_classroom(jsonb_build_object('op','join','id',room->>'invitation'))->>'id' IS DISTINCT FROM room->>'id' THEN RAISE EXCEPTION 'Join not confirmed'; END IF;
 answer:=(public.biomedapp_fixture_classroom(jsonb_build_object('op','submit','id',task,'text','Fictional waveform','request_id',gen_random_uuid()))->>'id')::uuid;
 IF answer IS NULL OR public.biomedapp_narrow_training_receipt(task,false)->>'status' IS DISTINCT FROM 'not_eligible'
 THEN RAISE EXCEPTION 'Unexpected submission or eligibility'; END IF;
 PERFORM set_config('request.jwt.claim.sub',o::text,true),
 set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','email','dot-owner@example.invalid')::text,true);
 IF public.biomedapp_fixture_classroom(jsonb_build_object('op','grade','id',answer,'text','Fictional check','grade',80))->>'id' IS DISTINCT FROM answer::text THEN RAISE EXCEPTION 'Grade not confirmed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',s::text,true),
 set_config('request.jwt.claims',jsonb_build_object('sub',s,'role','authenticated','email','dot-student@university.invalid')::text,true);
 receipt:=public.biomedapp_narrow_training_receipt(task,true);
 IF receipt->>'status' IS DISTINCT FROM 'active'
 OR public.biomedapp_narrow_training_verify((receipt->>'serial')::uuid)->>'status' IS DISTINCT FROM 'active'
 THEN RAISE EXCEPTION 'Training issue/readback not confirmed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',o::text,true),
 set_config('request.jwt.claims',jsonb_build_object('sub',o,'role','authenticated','email','dot-owner@example.invalid')::text,true);
 v:=public.biomedapp_narrow_training_revoke((receipt->>'serial')::uuid,'test_cleanup');
 IF v->>'status' IS DISTINCT FROM 'revoked'
 OR public.biomedapp_narrow_training_verify((receipt->>'serial')::uuid)->>'status' IS DISTINCT FROM 'revoked'
 THEN RAISE EXCEPTION 'Training revocation/readback not confirmed'; END IF;
 PERFORM set_config('request.jwt.claim.sub',s::text,true),
 set_config('request.jwt.claims',jsonb_build_object('sub',s,'role','authenticated','email','dot-student@university.invalid')::text,true);
 IF public.biomedapp_narrow_training_receipt(task,true)->>'status' IS DISTINCT FROM 'revoked'
 THEN RAISE EXCEPTION 'The withdrawn serial must never reactivate'; END IF;
END
$verify$;
ROLLBACK TO SAVEPOINT fixture_smoke;
RELEASE SAVEPOINT fixture_smoke;
DO $$ BEGIN
 IF EXISTS(SELECT FROM biomed_fixture_classroom.rooms) OR EXISTS(SELECT FROM biomed_fixture_classroom.training_receipts)
 THEN RAISE EXCEPTION 'Fictional smoke fixture survived rollback'; END IF;
END $$;
COMMIT;
SELECT 'CLASSROOM_TRAINING_INSTALLED_TESTED' AS result,
 to_regprocedure('public.biomedapp_fixture_classroom(jsonb)') IS NOT NULL AND
 to_regprocedure('public.biomedapp_narrow_training_verify(uuid)') IS NOT NULL AS ready;
