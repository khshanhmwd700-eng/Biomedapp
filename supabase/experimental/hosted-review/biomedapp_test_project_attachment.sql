-- OPTIONAL EXPERIMENTAL: verified biomedapp_test only. Not a production migration.
BEGIN;
DO $$
BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL OR
    to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
   RAISE EXCEPTION 'Requires scoped BIOMEDAPP fixture plus Storage schema';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR
    NOT EXISTS (SELECT FROM pg_class WHERE oid='storage.objects'::regclass AND relrowsecurity) OR
    NOT EXISTS (SELECT FROM pg_class WHERE oid='storage.buckets'::regclass AND relrowsecurity) OR
    EXISTS (SELECT FROM storage.buckets WHERE id='biomedapp-dot-project-fixture-v1' OR name='biomedapp-dot-project-fixture-v1') THEN
   RAISE EXCEPTION 'Storage fixture not ready or fixture bucket already exists';
 END IF;
END $$;

INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('biomedapp-dot-project-fixture-v1','biomedapp-dot-project-fixture-v1',false,1024,ARRAY['text/plain']);

-- Isolate the new bucket configuration even if client bucket grants exist.
CREATE POLICY dot_project_fixture_bucket_insert ON storage.buckets AS RESTRICTIVE FOR INSERT
 WITH CHECK (id <> 'biomedapp-dot-project-fixture-v1');
CREATE POLICY dot_project_fixture_bucket_update ON storage.buckets AS RESTRICTIVE FOR UPDATE
 USING (id <> 'biomedapp-dot-project-fixture-v1') WITH CHECK (id <> 'biomedapp-dot-project-fixture-v1');
CREATE POLICY dot_project_fixture_bucket_delete ON storage.buckets AS RESTRICTIVE FOR DELETE
 USING (id <> 'biomedapp-dot-project-fixture-v1');

CREATE FUNCTION public.biomedapp_fixture_attachment_own_path(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND public.biomedapp_hosted_fixture_ready()
  AND EXISTS (
   SELECT FROM public.dot_private_project_deposits d
    WHERE d.author_id=auth.uid()
      AND d.deposit_id::text = split_part(p_path,'/',1)
      AND p_path=split_part(p_path,'/',1) || '/fixture.txt'
  );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_attachment_own_path(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_attachment_own_path(text) TO authenticated;
-- Restrictive policies apply even alongside unrelated permissive Storage policies.
-- CASE avoids helper execution for guest or unrelated buckets.
CREATE POLICY dot_project_fixture_select_guard ON storage.objects AS RESTRICTIVE FOR SELECT
 USING (CASE WHEN bucket_id <> 'biomedapp-dot-project-fixture-v1' THEN true
             WHEN current_user='authenticated' THEN public.biomedapp_fixture_attachment_own_path(name) ELSE false END);
CREATE POLICY dot_project_fixture_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT
 WITH CHECK (CASE WHEN bucket_id <> 'biomedapp-dot-project-fixture-v1' THEN true
             WHEN current_user='authenticated' THEN public.biomedapp_fixture_attachment_own_path(name) ELSE false END);
CREATE POLICY dot_project_fixture_delete_guard ON storage.objects AS RESTRICTIVE FOR DELETE
 USING (CASE WHEN bucket_id <> 'biomedapp-dot-project-fixture-v1' THEN true
             WHEN current_user='authenticated' THEN public.biomedapp_fixture_attachment_own_path(name) ELSE false END);
CREATE POLICY dot_project_fixture_no_update ON storage.objects AS RESTRICTIVE FOR UPDATE
 USING (bucket_id <> 'biomedapp-dot-project-fixture-v1') WITH CHECK (bucket_id <> 'biomedapp-dot-project-fixture-v1');
CREATE POLICY dot_project_fixture_select ON storage.objects FOR SELECT TO authenticated
 USING (bucket_id='biomedapp-dot-project-fixture-v1');
CREATE POLICY dot_project_fixture_insert ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id='biomedapp-dot-project-fixture-v1');
CREATE POLICY dot_project_fixture_delete ON storage.objects FOR DELETE TO authenticated
 USING (bucket_id='biomedapp-dot-project-fixture-v1');
COMMIT;
