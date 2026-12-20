-- Experimental two-fictional-account classroom only; verify rmbdcngpkpytlkegwnpr independently.
BEGIN;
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
COMMIT;
SELECT 'BIOMEDAPP_TEST_NARROW_CLASSROOM_SQL_INSTALLED' AS result,
 to_regprocedure('public.biomedapp_fixture_classroom(jsonb)') IS NOT NULL AS classroom_rpc_present,
 (SELECT count(*)=4 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='biomed_fixture_classroom' AND c.relkind='r' AND c.relrowsecurity
  AND c.relname IN ('rooms','members','tasks','answers')) AS four_rls_tables_present;
