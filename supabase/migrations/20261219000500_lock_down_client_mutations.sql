-- Replace client-trusted writes with narrow RLS policies and validated RPCs.
BEGIN;

CREATE OR REPLACE FUNCTION public.biomedapp_is_active_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
      AND p.is_active IS TRUE AND p.is_suspended IS FALSE
  );
$$;
CREATE OR REPLACE FUNCTION public.biomedapp_has_content_role()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
      AND p.is_active IS TRUE AND p.is_suspended IS FALSE
      AND p.role IN ('editor', 'content_manager', 'super_admin', 'owner')
  );
$$;
CREATE OR REPLACE FUNCTION public.biomedapp_can_review()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
      AND p.is_active IS TRUE AND p.is_suspended IS FALSE
      AND p.role IN ('reviewer', 'content_manager', 'super_admin', 'owner')
  );
$$;
CREATE OR REPLACE FUNCTION public.biomedapp_can_manage_universities()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = auth.uid()
      AND p.is_active IS TRUE AND p.is_suspended IS FALSE
      AND p.role IN ('super_admin', 'owner')
  );
$$;
REVOKE ALL ON FUNCTION public.biomedapp_is_active_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_has_content_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_can_review() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_can_manage_universities() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_is_active_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_has_content_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_can_review() TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_can_manage_universities() TO authenticated;

-- Encyclopedia content is public only after approval; writes require a live content role.
ALTER TABLE public.encyclopedia_items ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.encyclopedia_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.encyclopedia_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.encyclopedia_items TO authenticated;
DO $$ DECLARE pol record; BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'encyclopedia_items' LOOP
    EXECUTE format('DROP POLICY %I ON public.encyclopedia_items', pol.policyname);
  END LOOP;
END $$;
CREATE POLICY biomedapp_items_read_approved ON public.encyclopedia_items
FOR SELECT TO anon, authenticated USING (status = 'approved' OR public.biomedapp_has_content_role());
CREATE POLICY biomedapp_items_insert_editor ON public.encyclopedia_items
FOR INSERT TO authenticated WITH CHECK (public.biomedapp_has_content_role());
CREATE POLICY biomedapp_items_update_editor ON public.encyclopedia_items
FOR UPDATE TO authenticated USING (public.biomedapp_has_content_role()) WITH CHECK (public.biomedapp_has_content_role());
CREATE POLICY biomedapp_items_delete_editor ON public.encyclopedia_items
FOR DELETE TO authenticated USING (public.biomedapp_has_content_role());

-- Bind review submissions to auth.uid() and prevent client-side status changes/deletes.
ALTER TABLE public.review_queue ADD COLUMN IF NOT EXISTS submitted_by uuid;
ALTER TABLE public.review_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.review_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.review_queue TO authenticated;
DO $$ DECLARE pol record; BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'review_queue' LOOP
    EXECUTE format('DROP POLICY %I ON public.review_queue', pol.policyname);
  END LOOP;
END $$;
CREATE POLICY biomedapp_review_queue_read_own_or_reviewer ON public.review_queue
FOR SELECT TO authenticated USING (submitted_by = auth.uid() OR public.biomedapp_can_review());

CREATE OR REPLACE FUNCTION public.biomedapp_submit_review_request(p_request_id text, p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE profile_row public.profiles%ROWTYPE; request_type text; request_title text; contributor_name text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.biomedapp_is_active_user() THEN RAISE EXCEPTION 'Active authentication required'; END IF;
  IF length(coalesce(p_request_id, '')) = 0 OR length(p_request_id) > 160 OR p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Invalid review request';
  END IF;
  request_type := p_payload->>'reqType';
  IF request_type NOT IN ('device', 'project', 'edit_item', 'scientific_error_report') THEN RAISE EXCEPTION 'Unsupported review request type'; END IF;
  request_title := btrim(coalesce(p_payload->>'title', ''));
  IF request_title = '' OR length(request_title) > 500 THEN RAISE EXCEPTION 'A valid request title is required'; END IF;
  SELECT * INTO profile_row FROM public.profiles WHERE id = auth.uid();
  contributor_name := coalesce(nullif(profile_row.full_name, ''), nullif(profile_row.email, ''), 'عضو');
  INSERT INTO public.review_queue(id, req_type, dept_key, target_item_id, contributor, title, summary, payload, submitted_by)
  VALUES (p_request_id, request_type, left(coalesce(p_payload->>'deptKey', ''), 120),
    left(coalesce(p_payload->>'targetItemId', ''), 160), contributor_name,
    request_title, left(coalesce(p_payload->>'description', p_payload->>'problem', ''), 3000),
    p_payload || jsonb_build_object('contributor', contributor_name), auth.uid());
  RETURN jsonb_build_object('id', p_request_id, 'status', 'pending');
END;
$$;

CREATE OR REPLACE FUNCTION public.biomedapp_remove_review_request(p_request_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE removed_id text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.biomedapp_can_review() THEN RAISE EXCEPTION 'Review permission required'; END IF;
  DELETE FROM public.review_queue WHERE id::text = p_request_id RETURNING id::text INTO removed_id;
  IF removed_id IS NULL THEN RAISE EXCEPTION 'Review request was not found'; END IF;
  RETURN jsonb_build_object('id', removed_id, 'status', 'removed');
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_submit_review_request(text, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.biomedapp_remove_review_request(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_submit_review_request(text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.biomedapp_remove_review_request(text) TO authenticated;

-- University directory updates are limited to the existing super-admin/owner role.
ALTER TABLE public.arab_universities ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.arab_universities FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.arab_universities TO anon, authenticated;
GRANT UPDATE ON TABLE public.arab_universities TO authenticated;
DO $$ DECLARE pol record; BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'arab_universities' LOOP
    EXECUTE format('DROP POLICY %I ON public.arab_universities', pol.policyname);
  END LOOP;
END $$;
CREATE POLICY biomedapp_universities_public_read ON public.arab_universities
FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY biomedapp_universities_admin_update ON public.arab_universities
FOR UPDATE TO authenticated USING (public.biomedapp_can_manage_universities()) WITH CHECK (public.biomedapp_can_manage_universities());

CREATE OR REPLACE FUNCTION public.biomedapp_refresh_university_contributions_count(p_university_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE contribution_count bigint; updated_id text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.biomedapp_has_content_role() THEN RAISE EXCEPTION 'Content role required'; END IF;
  SELECT count(*) INTO contribution_count FROM public.encyclopedia_items
  WHERE status = 'approved' AND coalesce(payload->>'universityId', payload->>'university_id', '') = p_university_id;
  UPDATE public.arab_universities SET contributions_count = contribution_count, updated_at = now()
  WHERE id::text = p_university_id RETURNING id::text INTO updated_id;
  IF updated_id IS NULL THEN RAISE EXCEPTION 'University record was not found'; END IF;
  RETURN jsonb_build_object('updated', true, 'university_id', updated_id, 'contributions_count', contribution_count);
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_refresh_university_contributions_count(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_refresh_university_contributions_count(text) TO authenticated;

-- Public broadcasts can be created only through the canonical-owner RPC.
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.notifications TO anon, authenticated;
DO $$ DECLARE pol record; BEGIN
  FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'notifications' LOOP
    EXECUTE format('DROP POLICY %I ON public.notifications', pol.policyname);
  END LOOP;
END $$;
CREATE POLICY biomedapp_notifications_public_read ON public.notifications
FOR SELECT TO anon USING (is_external IS TRUE AND target_user IS NULL);
CREATE POLICY biomedapp_notifications_member_read ON public.notifications
FOR SELECT TO authenticated USING (
  (is_external IS TRUE AND target_user IS NULL)
  OR (target_user::text = auth.uid()::text AND public.biomedapp_is_active_user())
);

CREATE OR REPLACE FUNCTION public.biomedapp_publish_broadcast(p_title text, p_body text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid; user_row auth.users%ROWTYPE; notification_id text; title_value text := btrim(coalesce(p_title, '')); body_value text := btrim(coalesce(p_body, ''));
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_id';
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM canonical_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Canonical owner authorization required'; END IF;
  IF title_value = '' AND body_value = '' THEN RAISE EXCEPTION 'A notification title or message is required'; END IF;
  IF length(title_value) > 180 OR length(body_value) > 3000 THEN RAISE EXCEPTION 'Notification exceeds the allowed length'; END IF;
  INSERT INTO public.notifications(title, body, is_external, created_by)
  VALUES (coalesce(nullif(title_value, ''), 'تبليغ موسوعة الطب الحياتي'), coalesce(nullif(body_value, ''), 'تم نشر تحديث جديد للأعضاء.'), true, auth.uid())
  RETURNING id::text INTO notification_id;
  IF notification_id IS NULL THEN RAISE EXCEPTION 'Notification insert was not confirmed'; END IF;
  RETURN jsonb_build_object('id', notification_id, 'is_external', true);
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_publish_broadcast(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_publish_broadcast(text, text) TO authenticated;

COMMIT;
