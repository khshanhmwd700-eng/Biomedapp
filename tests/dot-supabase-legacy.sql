-- BIOMEDAPP disposable test-only schema. This is NOT a recovered production baseline.
BEGIN;
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL OR
     to_regclass('public.rank_requests') IS NOT NULL OR
     to_regclass('public.arab_universities') IS NOT NULL OR
     to_regclass('public.encyclopedia_items') IS NOT NULL OR
     to_regclass('public.review_queue') IS NOT NULL OR
     to_regclass('public.notifications') IS NOT NULL OR
     to_regclass('public.biomedapp_security_settings') IS NOT NULL OR
     to_regclass('public.dot_supabase_fixture_guard') IS NOT NULL THEN
    RAISE EXCEPTION 'A fresh, disposable test database is required; refusing existing application tables';
  END IF;
  IF (SELECT count(*) FROM auth.users) <> 2 OR
     (SELECT count(*) FROM auth.users WHERE email IN ('dot-owner@example.invalid', 'dot-student@university.invalid') AND email_confirmed_at IS NOT NULL) <> 2 THEN
    RAISE EXCEPTION 'Expected exactly two confirmed fictional fixture accounts';
  END IF;
END $$;
CREATE TABLE public.profiles(
  id uuid PRIMARY KEY REFERENCES auth.users(id), role text NOT NULL DEFAULT 'student',
  full_name text, email text, username text, university text, university_name text,
  university_id uuid, academic_email text, country_ar text, governorate_ar text, stage text,
  bio text, avatar_url text, is_active boolean NOT NULL DEFAULT true,
  is_suspended boolean NOT NULL DEFAULT false, created_at timestamptz DEFAULT now()
);
CREATE TABLE public.rank_requests(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, full_name text, email text,
  university text, requested_role text, note text, status text
);
CREATE TABLE public.arab_universities(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name_ar text, email_domain text,
  country_ar text, governorate_ar text, members_count bigint DEFAULT 0,
  contributions_count bigint DEFAULT 0, updated_at timestamptz
);
CREATE TABLE public.encyclopedia_items(id text PRIMARY KEY, status text, payload jsonb);
CREATE TABLE public.review_queue(
  id text PRIMARY KEY, req_type text, dept_key text, target_item_id text,
  contributor text, title text, summary text, payload jsonb
);
CREATE TABLE public.notifications(
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, title text, body text,
  is_external boolean, created_by uuid, target_user uuid, created_at timestamptz DEFAULT now()
);
CREATE TABLE public.biomedapp_security_settings(setting_key text PRIMARY KEY, setting_value text NOT NULL);
INSERT INTO public.biomedapp_security_settings VALUES ('canonical_owner_email','dot-owner@example.invalid');
INSERT INTO public.profiles(id,role,email,username,full_name)
SELECT id, CASE WHEN email='dot-owner@example.invalid' THEN 'owner' ELSE 'student' END,email,email,
       CASE WHEN email='dot-owner@example.invalid' THEN 'Dot Fixture Owner' ELSE 'Dot Fixture Student' END
FROM auth.users;
CREATE TABLE public.dot_supabase_fixture_guard(marker text PRIMARY KEY, ready boolean NOT NULL DEFAULT false);
INSERT INTO public.dot_supabase_fixture_guard(marker) VALUES ('biomedapp-dot-fictional-local-v1');
ALTER TABLE public.dot_supabase_fixture_guard ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.dot_supabase_fixture_guard FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.dot_supabase_fixture_guard TO anon, authenticated;
CREATE POLICY dot_supabase_fixture_read ON public.dot_supabase_fixture_guard
FOR SELECT TO anon, authenticated USING (true);
COMMIT;
