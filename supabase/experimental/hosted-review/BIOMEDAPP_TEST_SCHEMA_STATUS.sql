-- BIOMEDAPP: catalog-only verification. Run only in the independently verified test project's SQL Editor.
-- No role changes, RPC invocation, DDL, data reads, or writes. Does NOT prove URL/project identity or HTTP.
WITH expected(module, kind, object_name) AS (
 VALUES
 ('01_records','table','public.biomedapp_hosted_fixture_scope'),
 ('01_records','table','public.dot_private_project_deposits'),
 ('01_records','table','public.dot_private_project_revisions'),
 ('01_records','table','public.biomedapp_fixture_acknowledgements'),
 ('01_records','rpc','public.biomedapp_fixture_integration_capabilities()'),
 ('01_records','rpc','public.biomedapp_fixture_project_read(uuid)'),
 ('02_storage','table','storage.buckets'),
 ('02_storage','table','storage.objects'),
 ('02_storage','rpc','public.biomedapp_fixture_attachment_capability(uuid)'),
 ('02_storage','rpc','public.biomedapp_fixture_attachment_own_path(text)'),
 ('03_phase3_permissions','table','public.bio_items'),
 ('03_phase3_permissions','table','biomed_internal.rules'),
 ('03_phase3_permissions','helper','public.bio_can(text,text)'),
 ('03_phase3_permissions','helper','public.bio_rank()'),
 ('03_phase3_permissions','helper','public.bio_available(text)'),
 ('04_classrooms','table','biomed_internal.rooms'),
 ('04_classrooms','table','biomed_internal.enrolled'),
 ('04_classrooms','table','biomed_internal.tasks'),
 ('04_classrooms','table','biomed_internal.answers'),
 ('04_classrooms','rpc','public.bio_learning(jsonb)'),
 ('05_league_base','table','public.bio_seasons'),
 ('05_league_base','table','public.bio_entries'),
 ('05_league_base','table','public.bio_teams'),
 ('05_league_base','table','public.bio_scores'),
 ('05_league_base','table','public.bio_judges'),
 ('05_league_base','rpc','public.bio_association(text,jsonb)'),
 ('06_league_standings','rpc','public.bio_league_standings(uuid)'),
 ('06_league_standings','policy','judge_own_score'),
 ('07_project_review','table','public.dot_fixture_project_review_requests'),
 ('07_project_review','table','public.dot_fixture_project_review_decisions'),
 ('07_project_review','rpc','public.biomedapp_fixture_project_review_request(uuid,integer)'),
 ('07_project_review','rpc','public.biomedapp_fixture_project_review_read(uuid)'),
 ('07_project_review','rpc','public.biomedapp_fixture_project_review_decide(uuid,text,text)'),
 ('08_training_receipts','table','biomed_internal.fixture_training_rules'),
 ('08_training_receipts','table','biomed_internal.fixture_training_receipts'),
 ('08_training_receipts','table','biomed_internal.fixture_training_revocations'),
 ('08_training_receipts','rpc','public.biomedapp_fixture_training_designate(uuid,integer,boolean)'),
 ('08_training_receipts','rpc','public.biomedapp_fixture_training_receipt(uuid,boolean)'),
 ('08_training_receipts','rpc','public.biomedapp_fixture_training_verify(uuid)'),
 ('08_training_receipts','rpc','public.biomedapp_fixture_training_revoke(uuid,text)')
), objects AS (
 SELECT e.*,c.oid AS relation, f.oid AS routine,
  CASE e.kind WHEN 'table' THEN c.oid IS NOT NULL WHEN 'policy' THEN p.policyname IS NOT NULL ELSE f.oid IS NOT NULL END AS present,
  CASE e.kind WHEN 'table' THEN coalesce(c.relrowsecurity,false)
   WHEN 'policy' THEN p.policyname IS NOT NULL
    AND NOT EXISTS(SELECT FROM pg_catalog.pg_policies old WHERE old.schemaname='public'
       AND old.tablename='bio_scores' AND old.policyname='publish')
   WHEN 'helper' THEN coalesce(f.prosecdef,false)
   ELSE coalesce(f.prosecdef AND pg_catalog.has_function_privilege('authenticated',f.oid,'EXECUTE')
          AND NOT pg_catalog.has_function_privilege('anon',f.oid,'EXECUTE'),false)
  END AS expected_shape
 FROM expected e
 LEFT JOIN pg_catalog.pg_class c ON c.oid=CASE WHEN e.kind='table' THEN pg_catalog.to_regclass(e.object_name) ELSE NULL END
 LEFT JOIN pg_catalog.pg_proc f ON f.oid=CASE WHEN e.kind IN ('rpc','helper') THEN pg_catalog.to_regprocedure(e.object_name) ELSE NULL END
 LEFT JOIN pg_catalog.pg_policies p ON e.kind='policy' AND p.schemaname='public'
   AND p.tablename='bio_scores' AND p.policyname=e.object_name
)
SELECT module,
 CASE WHEN bool_and(expected_shape) THEN 'catalog_present'
      WHEN bool_or(present) THEN 'partial_or_shape_mismatch'
      ELSE 'not_installed' END AS catalog_status,
 count(*) FILTER (WHERE expected_shape) AS matching,
 count(*) AS expected,
 coalesce(string_agg(object_name,', ' ORDER BY object_name) FILTER (WHERE NOT expected_shape),'') AS missing_or_mismatch
FROM objects GROUP BY module ORDER BY module;
