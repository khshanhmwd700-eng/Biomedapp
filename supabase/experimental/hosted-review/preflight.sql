-- Do not use until the SQL editor's project ref is independently verified as rmbdcngpkpytlkegwnpr.
-- Replace both NULL::uuid placeholders locally with the independently verified fictional fixture UUIDs.
-- No account email, UUID, or settings value is returned. No RPC invoked.
BEGIN READ ONLY;
WITH expected AS (
  SELECT NULL::uuid AS owner_id, NULL::uuid AS author_id
), auth_match AS (
  SELECT count(*) = 2 AS only_two_auth_users,
         count(*) FILTER (WHERE u.id = e.owner_id AND u.email_confirmed_at IS NOT NULL) = 1 AS confirmed_owner,
         count(*) FILTER (WHERE u.id = e.author_id AND u.email_confirmed_at IS NOT NULL) = 1 AS confirmed_author
  FROM auth.users u CROSS JOIN expected e
), profile_match AS (
  SELECT count(*) = 2 AS only_two_profiles,
         count(*) FILTER (WHERE p.role = 'owner') = 1 AS single_owner_role,
         count(*) FILTER (WHERE p.id = e.owner_id AND p.role = 'owner' AND p.is_active AND NOT p.is_suspended) = 1 AS active_owner,
         count(*) FILTER (WHERE p.id = e.author_id AND p.role = 'student' AND p.is_active AND NOT p.is_suspended) = 1 AS active_student
  FROM public.profiles p CROSS JOIN expected e
)
SELECT (e.owner_id IS NOT NULL AND e.author_id IS NOT NULL AND e.owner_id <> e.author_id) AS distinct_expected_ids,
       a.*, p.*,
       EXISTS (SELECT FROM public.biomedapp_security_settings s WHERE s.setting_key='canonical_owner_id' AND s.setting_value=e.owner_id::text) AS pinned_owner,
       EXISTS (
         SELECT FROM pg_catalog.pg_proc f JOIN pg_catalog.pg_namespace n ON n.oid = f.pronamespace
         WHERE n.nspname='public' AND f.proname='biomedapp_is_current_user_owner' AND f.pronargs=0
           AND f.prosecdef AND f.prorettype='boolean'::regtype
       ) AS owner_helper_contract,
       EXISTS (SELECT FROM pg_catalog.pg_class c WHERE c.oid='public.profiles'::regclass AND c.relrowsecurity) AS profile_rls,
       EXISTS (
         SELECT FROM pg_catalog.pg_trigger t WHERE t.tgrelid='public.profiles'::regclass
           AND t.tgfoid=to_regprocedure('public.biomedapp_guard_canonical_owner_profile()')
           AND t.tgenabled IN ('O','A')
       ) AS canonical_guard_enabled,
       to_regclass('public.dot_private_project_deposits') IS NULL AS no_disposable_project_table,
       to_regclass('public.dot_private_project_revisions') IS NULL AS no_disposable_revision_table
FROM expected e CROSS JOIN auth_match a CROSS JOIN profile_match p;
ROLLBACK;
