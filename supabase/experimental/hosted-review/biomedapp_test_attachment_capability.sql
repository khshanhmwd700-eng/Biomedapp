-- Companion to biomedapp_test_project_attachment.sql; verified fixture project only.
BEGIN;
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
