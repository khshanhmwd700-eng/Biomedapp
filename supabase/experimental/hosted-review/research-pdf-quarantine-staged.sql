-- OPTIONAL FICTIONAL QUARANTINE. Verify biomedapp_test project identity independently.
-- No scanner, downloads, public publication, real files, or changes to existing buckets.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
 OR to_regprocedure('public.dot_private_project_fixture_author()') IS NULL
 OR to_regclass('public.biomedapp_hosted_fixture_scope') IS NULL
 OR to_regclass('storage.objects') IS NULL OR to_regclass('storage.buckets') IS NULL
 THEN RAISE EXCEPTION 'Scoped fictional records and Storage schema required'; END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR NOT EXISTS(
  SELECT FROM public.biomedapp_hosted_fixture_scope f
  JOIN auth.users o ON o.id=f.owner_id AND o.email='dot-owner@example.invalid' AND o.email_confirmed_at IS NOT NULL
  JOIN auth.users s ON s.id=f.author_id AND s.email='dot-student@university.invalid' AND s.email_confirmed_at IS NOT NULL WHERE f.singleton)
 OR (SELECT count(*) FROM pg_catalog.pg_class WHERE oid IN ('storage.buckets'::regclass,'storage.objects'::regclass) AND relrowsecurity)<>2
 THEN RAISE EXCEPTION 'Fictional quarantine scope or Storage RLS mismatch'; END IF;
END $$;
CREATE SCHEMA biomed_fixture_research;
REVOKE ALL ON SCHEMA biomed_fixture_research FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE biomed_fixture_research.items(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 author uuid NOT NULL REFERENCES auth.users(id),
 kind text NOT NULL CHECK(kind IN('paper','book'))
);
CREATE TABLE biomed_fixture_research.versions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 item uuid NOT NULL REFERENCES biomed_fixture_research.items(id),
 version_no int NOT NULL CHECK(version_no BETWEEN 1 AND 20),
 request_id uuid UNIQUE NOT NULL,
 title text NOT NULL CHECK(char_length(title) BETWEEN 2 AND 160),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 UNIQUE(item,version_no)
);
CREATE TABLE biomed_fixture_research.consents(
 version uuid PRIMARY KEY REFERENCES biomed_fixture_research.versions(id),
 shared_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 withdrawn_at timestamptz CHECK(withdrawn_at>=shared_at)
);
DO $$ DECLARE t text;BEGIN
 FOREACH t IN ARRAY ARRAY['items','versions','consents'] LOOP
  EXECUTE format('ALTER TABLE biomed_fixture_research.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON TABLE biomed_fixture_research.%I FROM PUBLIC,anon,authenticated,service_role',t);
 END LOOP;
END $$;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('biomedapp-dot-research-quarantine-v1','biomedapp-dot-research-quarantine-v1',false,1048576,ARRAY['application/pdf']);
CREATE FUNCTION public.biomedapp_fixture_research_can_upload(p_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT public.biomedapp_hosted_fixture_ready()
 AND EXISTS(SELECT FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton AND f.author_id=auth.uid())
 AND EXISTS(SELECT FROM storage.buckets b WHERE b.id='biomedapp-dot-research-quarantine-v1'
  AND b.name=b.id AND NOT b.public AND b.file_size_limit=1048576 AND b.allowed_mime_types=ARRAY['application/pdf'])
 AND EXISTS(SELECT FROM biomed_fixture_research.versions v JOIN biomed_fixture_research.items i ON i.id=v.item
  WHERE i.author=auth.uid() AND v.id::text=split_part(p_name,'/',1) AND p_name=split_part(p_name,'/',1)||'/original.pdf')
$$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_research_can_upload(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_research_can_upload(text) TO authenticated;
CREATE POLICY fixture_research_folder_insert ON storage.objects AS RESTRICTIVE FOR INSERT
 WITH CHECK(CASE WHEN bucket_id <> 'biomedapp-dot-research-quarantine-v1' THEN true
   WHEN current_user='authenticated' THEN public.biomedapp_fixture_research_can_upload(name) ELSE false END);
CREATE POLICY fixture_research_author_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='biomedapp-dot-research-quarantine-v1');
-- No original retrieval for either actor before independent malware/content screening exists.
CREATE POLICY fixture_research_no_read ON storage.objects AS RESTRICTIVE FOR SELECT
 USING(bucket_id <> 'biomedapp-dot-research-quarantine-v1');
CREATE POLICY fixture_research_no_replace ON storage.objects AS RESTRICTIVE FOR UPDATE
 USING(bucket_id <> 'biomedapp-dot-research-quarantine-v1') WITH CHECK(bucket_id <> 'biomedapp-dot-research-quarantine-v1');
CREATE POLICY fixture_research_no_delete ON storage.objects AS RESTRICTIVE FOR DELETE
 USING(bucket_id <> 'biomedapp-dot-research-quarantine-v1');
CREATE POLICY fixture_research_no_bucket_insert ON storage.buckets AS RESTRICTIVE FOR INSERT
 WITH CHECK(id<>'biomedapp-dot-research-quarantine-v1');
CREATE POLICY fixture_research_no_bucket_update ON storage.buckets AS RESTRICTIVE FOR UPDATE
 USING(id<>'biomedapp-dot-research-quarantine-v1') WITH CHECK(id<>'biomedapp-dot-research-quarantine-v1');
CREATE POLICY fixture_research_no_bucket_delete ON storage.buckets AS RESTRICTIVE FOR DELETE
 USING(id<>'biomedapp-dot-research-quarantine-v1');

CREATE FUNCTION public.biomedapp_fixture_research_quarantine(cmd jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=public.dot_private_project_fixture_author();
DECLARE student boolean; reviewer boolean; op text; v_req uuid; v_item_id uuid; v_version_id uuid;
DECLARE v_item biomed_fixture_research.items%ROWTYPE; v_version biomed_fixture_research.versions%ROWTYPE;
DECLARE v_kind text; v_title text; v_no int; present boolean; out_json jsonb;
BEGIN
 SELECT f.author_id=who,f.owner_id=who AND public.biomedapp_is_current_user_owner() IS TRUE
 INTO STRICT student,reviewer FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton;
 IF NOT(student OR reviewer) OR jsonb_typeof(cmd) IS DISTINCT FROM 'object' OR octet_length(cmd::text)>4096
 THEN RAISE EXCEPTION 'Fictional research operation unavailable' USING ERRCODE='42501'; END IF;
 op:=cmd->>'op';
 IF op='ping' THEN RETURN jsonb_build_object(
  'ready', EXISTS(SELECT FROM storage.buckets b WHERE b.id='biomedapp-dot-research-quarantine-v1' AND b.name=b.id
    AND NOT b.public AND b.file_size_limit=1048576 AND b.allowed_mime_types=ARRAY['application/pdf'])
  AND (SELECT count(*) FROM pg_catalog.pg_class WHERE oid IN ('storage.buckets'::regclass,'storage.objects'::regclass) AND relrowsecurity)=2
  AND (SELECT count(*) FROM pg_catalog.pg_policies p WHERE p.schemaname='storage' AND
     ((p.tablename='objects' AND p.policyname IN ('fixture_research_folder_insert','fixture_research_no_read','fixture_research_no_replace','fixture_research_no_delete'))
       OR (p.tablename='buckets' AND p.policyname IN ('fixture_research_no_bucket_insert','fixture_research_no_bucket_update','fixture_research_no_bucket_delete')))
     AND p.permissive='RESTRICTIVE')=7,
  'stage','quarantine_only','bucket','biomedapp-dot-research-quarantine-v1','download_enabled',false,'publication_enabled',false); END IF;
 IF op='review' AND reviewer THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('review_ref',v.id,'kind',i.kind,'title',v.title,
   'version',v.version_no,'shared_at',c.shared_at,'stage','quarantine_only') ORDER BY c.shared_at,v.id),'[]')
  INTO out_json FROM biomed_fixture_research.consents c JOIN biomed_fixture_research.versions v ON v.id=c.version
  JOIN biomed_fixture_research.items i ON i.id=v.item WHERE c.withdrawn_at IS NULL;
  RETURN out_json;
 END IF;
 IF NOT student OR op IS NULL OR op NOT IN('reserve','inspect','share','withdraw')
 THEN RAISE EXCEPTION 'Fictional research operation unavailable' USING ERRCODE='42501'; END IF;
 IF op='reserve' THEN
  v_req:=(cmd->>'request_id')::uuid;v_item_id:=(cmd->>'item_id')::uuid;
  v_title:=btrim(cmd->>'title');v_kind:=cmd->>'kind';
  IF v_req IS NULL OR v_title IS NULL OR char_length(v_title) NOT BETWEEN 2 AND 160 OR v_title~'[[:cntrl:]]'
    OR v_kind IS NULL OR v_kind NOT IN('paper','book')
  THEN RAISE EXCEPTION 'Valid fictional research metadata required' USING ERRCODE='22023'; END IF;
  LOCK TABLE biomed_fixture_research.versions IN SHARE ROW EXCLUSIVE MODE;
  SELECT * INTO v_version FROM biomed_fixture_research.versions WHERE request_id=v_req;
  IF FOUND THEN
   SELECT * INTO STRICT v_item FROM biomed_fixture_research.items WHERE id=v_version.item AND author=who;
   IF v_item.kind<>v_kind OR v_version.title<>v_title
    OR (v_item_id IS NULL AND v_version.version_no<>1)
    OR (v_item_id IS NOT NULL AND v_item_id<>v_item.id)
   THEN RAISE EXCEPTION 'Research request already recorded with different metadata' USING ERRCODE='22023'; END IF;
  ELSE
   IF v_item_id IS NULL THEN
    IF (SELECT count(*) FROM biomed_fixture_research.items WHERE author=who)>=10 THEN
     RAISE EXCEPTION 'Fictional research item limit reached' USING ERRCODE='22023';
    END IF;
    INSERT INTO biomed_fixture_research.items(author,kind) VALUES(who,v_kind) RETURNING * INTO v_item;
   ELSE
    SELECT * INTO v_item FROM biomed_fixture_research.items WHERE id=v_item_id AND author=who AND kind=v_kind;
    IF NOT FOUND THEN RETURN NULL; END IF;
   END IF;
   SELECT coalesce(max(version_no),0)+1 INTO v_no FROM biomed_fixture_research.versions WHERE item=v_item.id;
   IF v_no>20 THEN RAISE EXCEPTION 'Fictional research version limit reached' USING ERRCODE='22023'; END IF;
   INSERT INTO biomed_fixture_research.versions(item,version_no,request_id,title)
    VALUES(v_item.id,v_no,v_req,v_title) RETURNING * INTO v_version;
  END IF;
 ELSE
  v_version_id:=(cmd->>'version_id')::uuid;
  SELECT v.* INTO v_version FROM biomed_fixture_research.versions v JOIN biomed_fixture_research.items i ON i.id=v.item
   WHERE v.id=v_version_id AND i.author=who;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT * INTO STRICT v_item FROM biomed_fixture_research.items WHERE id=v_version.item;
 END IF;
 SELECT EXISTS(SELECT FROM storage.objects s WHERE s.bucket_id='biomedapp-dot-research-quarantine-v1'
   AND s.name=v_version.id::text||'/original.pdf') INTO present;
 IF op='share' THEN
  IF NOT present THEN RAISE EXCEPTION 'Quarantined upload receipt is required before sharing metadata' USING ERRCODE='55000'; END IF;
  INSERT INTO biomed_fixture_research.consents(version) VALUES(v_version.id) ON CONFLICT(version) DO NOTHING;
  IF EXISTS(SELECT FROM biomed_fixture_research.consents WHERE version=v_version.id AND withdrawn_at IS NOT NULL)
  THEN RAISE EXCEPTION 'Consent was withdrawn for this version' USING ERRCODE='55000'; END IF;
 ELSIF op='withdraw' THEN
  UPDATE biomed_fixture_research.consents SET withdrawn_at=greatest(clock_timestamp(),shared_at)
   WHERE version=v_version.id AND withdrawn_at IS NULL;
 END IF;
 RETURN jsonb_build_object('item_id',v_item.id,'version_id',v_version.id,'version',v_version.version_no,
  'kind',v_item.kind,'title',v_version.title,'upload_path',v_version.id::text||'/original.pdf',
  'uploaded',present,'metadata_shared',EXISTS(SELECT FROM biomed_fixture_research.consents
   WHERE version=v_version.id AND withdrawn_at IS NULL),'stage','quarantine_only');
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_research_quarantine(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_research_quarantine(jsonb) TO authenticated;
COMMIT;
