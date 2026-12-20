-- OPTIONAL fictional hosted-style fixture only. Not a production migration.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
   OR to_regclass('public.dot_private_project_revisions') IS NULL
   OR to_regclass('public.dot_private_project_deposits') IS NULL THEN
    RAISE EXCEPTION 'Scoped fictional private project fixture required';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Scoped fictional private project fixture not ready';
 END IF;
END $$;
CREATE TABLE public.dot_fixture_project_review_requests(
  review_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deposit_id uuid NOT NULL,
  revision_no integer NOT NULL,
  submitted_by uuid NOT NULL REFERENCES auth.users(id),
  shared_label text NOT NULL CHECK(char_length(shared_label) BETWEEN 1 AND 160),
  revision_recorded_at timestamptz NOT NULL,
  shared_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT fixture_one_review_per_revision UNIQUE(deposit_id,revision_no),
  FOREIGN KEY(deposit_id,revision_no) REFERENCES public.dot_private_project_revisions(deposit_id,revision_no)
);
CREATE TABLE public.dot_fixture_project_review_decisions(
  review_id uuid PRIMARY KEY REFERENCES public.dot_fixture_project_review_requests(review_id),
  reviewer_id uuid NOT NULL REFERENCES auth.users(id),
  decision text NOT NULL CHECK(decision IN('accepted','changes_requested')),
  feedback text NOT NULL CHECK(char_length(feedback) BETWEEN 1 AND 500),
  decided_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.dot_fixture_project_review_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dot_fixture_project_review_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dot_fixture_project_review_requests,public.dot_fixture_project_review_decisions
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_fixture_project_review_request(p_deposit uuid,p_revision integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=public.dot_private_project_fixture_author(); v_id uuid;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.biomedapp_hosted_fixture_scope WHERE author_id=v_uid) THEN
  RAISE EXCEPTION 'Only the fictional student can request project review' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.dot_fixture_project_review_requests(deposit_id,revision_no,submitted_by,shared_label,revision_recorded_at)
 SELECT d.deposit_id,r.revision_no,v_uid,r.label,r.recorded_at FROM public.dot_private_project_deposits d
 JOIN public.dot_private_project_revisions r ON r.deposit_id=d.deposit_id
 WHERE d.deposit_id=p_deposit AND r.revision_no=p_revision AND d.author_id=v_uid
 ON CONFLICT(deposit_id,revision_no) DO NOTHING RETURNING review_id INTO v_id;
 IF NOT FOUND THEN
  SELECT q.review_id INTO v_id FROM public.dot_fixture_project_review_requests q
  WHERE q.deposit_id=p_deposit AND q.revision_no=p_revision AND q.submitted_by=v_uid;
 END IF;
 RETURN v_id;
END $$;

CREATE FUNCTION public.biomedapp_fixture_project_review_read(p_review uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=public.dot_private_project_fixture_author(); v_out jsonb;
BEGIN
 SELECT jsonb_build_object('review_id',q.review_id,'revision_no',q.revision_no,
    'shared_label',q.shared_label,'revision_recorded_at',q.revision_recorded_at,'shared_at',q.shared_at,
    'status',coalesce(d.decision,'pending'),'feedback',d.feedback,'decided_at',d.decided_at)
 INTO v_out FROM public.dot_fixture_project_review_requests q
 LEFT JOIN public.dot_fixture_project_review_decisions d ON d.review_id=q.review_id
 WHERE q.review_id=p_review AND
  (q.submitted_by=v_uid OR public.biomedapp_is_current_user_owner() IS TRUE);
 RETURN v_out;
END $$;

CREATE FUNCTION public.biomedapp_fixture_project_review_decide(p_review uuid,p_decision text,p_feedback text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_uid uuid:=public.dot_private_project_fixture_author(); v_replay public.dot_fixture_project_review_decisions%ROWTYPE;
BEGIN
 IF public.biomedapp_is_current_user_owner() IS DISTINCT FROM TRUE
   OR NOT EXISTS(SELECT 1 FROM public.biomedapp_hosted_fixture_scope WHERE owner_id=v_uid)
 THEN RAISE EXCEPTION 'Canonical fictional owner required' USING ERRCODE='42501'; END IF;
 IF p_decision IS NULL OR p_decision NOT IN('accepted','changes_requested') OR p_feedback IS NULL
   OR char_length(btrim(p_feedback)) NOT BETWEEN 1 AND 500
 THEN RAISE EXCEPTION 'Valid review decision and feedback required' USING ERRCODE='22023'; END IF;
 INSERT INTO public.dot_fixture_project_review_decisions(review_id,reviewer_id,decision,feedback)
 SELECT q.review_id,v_uid,p_decision,btrim(p_feedback) FROM public.dot_fixture_project_review_requests q
 WHERE q.review_id=p_review AND q.submitted_by<>v_uid ON CONFLICT(review_id) DO NOTHING;
 IF NOT FOUND THEN
  SELECT * INTO v_replay FROM public.dot_fixture_project_review_decisions WHERE review_id=p_review;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v_replay.decision<>p_decision OR v_replay.feedback<>btrim(p_feedback)
  THEN RAISE EXCEPTION 'Review already has a different immutable decision' USING ERRCODE='22023'; END IF;
 END IF;
 RETURN public.biomedapp_fixture_project_review_read(p_review);
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_project_review_request(uuid,integer),
 public.biomedapp_fixture_project_review_read(uuid),public.biomedapp_fixture_project_review_decide(uuid,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_project_review_request(uuid,integer),
 public.biomedapp_fixture_project_review_read(uuid),public.biomedapp_fixture_project_review_decide(uuid,text,text)
 TO authenticated;
COMMIT;
