-- Single-copy experimental Storage installation. Source: 16fbe06aa2601e416f7b56e955c97b53001a5b52.
-- Only paste in the independently verified biomedapp_test project SQL Editor:
-- https://supabase.com/dashboard/project/rmbdcngpkpytlkegwnpr/sql/new
-- Does not install records, add users, or change the existing deposit/acknowledgement.
BEGIN;
DO $verify_fixture$
BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
    OR to_regclass('public.biomedapp_hosted_fixture_scope') IS NULL THEN
   RAISE EXCEPTION 'BIOMEDAPP_TEST_STORAGE_FIXTURE_MISSING';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE
    OR NOT EXISTS (
      SELECT 1 FROM public.biomedapp_hosted_fixture_scope AS scope
      JOIN auth.users AS owner_user ON owner_user.id=scope.owner_id
      JOIN auth.users AS student_user ON student_user.id=scope.author_id
      WHERE scope.singleton
        AND owner_user.email='dot-owner@example.invalid' AND owner_user.email_confirmed_at IS NOT NULL
        AND student_user.email='dot-student@university.invalid' AND student_user.email_confirmed_at IS NOT NULL
    ) THEN
   RAISE EXCEPTION 'BIOMEDAPP_TEST_STORAGE_FIXTURE_MISMATCH';
 END IF;
END
$verify_fixture$;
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
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_fixture_attachment_own_path(text)') IS NULL
  OR to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
  OR public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE
  OR NOT EXISTS (SELECT FROM storage.buckets WHERE id='biomedapp-dot-project-fixture-v1' AND NOT public)
 THEN RAISE EXCEPTION 'Requires the installed scoped private Storage fixture'; END IF;
END $$;
CREATE FUNCTION public.biomedapp_fixture_attachment_capability(p_deposit uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object(
  'version','biomedapp-attachment-fixture-v1',
  'bucket','biomedapp-dot-project-fixture-v1',
  'ready',
   public.biomedapp_hosted_fixture_ready()
   AND EXISTS (SELECT FROM public.biomedapp_hosted_fixture_scope WHERE author_id=auth.uid())
   AND EXISTS (SELECT FROM storage.buckets WHERE id='biomedapp-dot-project-fixture-v1'
       AND name=id AND NOT public AND file_size_limit=1024 AND allowed_mime_types=ARRAY['text/plain'])
   AND (SELECT count(*) FROM pg_catalog.pg_class c WHERE c.oid IN ('storage.objects'::regclass,'storage.buckets'::regclass)
       AND c.relrowsecurity)=2
   AND (SELECT count(*) FROM pg_catalog.pg_policies p WHERE p.schemaname='storage'
        AND p.permissive='RESTRICTIVE' AND ((p.tablename='objects' AND p.policyname IN
        ('dot_project_fixture_insert_guard','dot_project_fixture_delete_guard','dot_project_fixture_select_guard','dot_project_fixture_no_update'))
        OR (p.tablename='buckets' AND p.policyname IN
        ('dot_project_fixture_bucket_insert','dot_project_fixture_bucket_update','dot_project_fixture_bucket_delete'))))=7,
  'own_deposit', coalesce(public.biomedapp_fixture_attachment_own_path(p_deposit::text||'/fixture.txt'),false)
 );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_attachment_capability(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_attachment_capability(uuid) TO authenticated;
COMMIT;
SELECT 'BIOMEDAPP_TEST_STORAGE_SQL_INSTALLED' AS result,
  EXISTS (
    SELECT 1 FROM storage.buckets WHERE id='biomedapp-dot-project-fixture-v1'
      AND name=id AND NOT public AND file_size_limit=1024
      AND allowed_mime_types=ARRAY['text/plain']
  ) AS private_bucket_present,
  to_regprocedure('public.biomedapp_fixture_attachment_capability(uuid)') IS NOT NULL AS readiness_rpc_present;
