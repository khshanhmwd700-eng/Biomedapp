-- Persist projects already submitted through review_queue and publish them atomically.
BEGIN;

CREATE TABLE IF NOT EXISTS public.biomedapp_projects (
  id text PRIMARY KEY,
  request_id text NOT NULL UNIQUE,
  title text NOT NULL,
  author text NOT NULL,
  university text NOT NULL DEFAULT '',
  published_by_uni text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  problem text NOT NULL DEFAULT '',
  tools text NOT NULL DEFAULT '',
  reviewed_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.biomedapp_projects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.biomedapp_projects FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.biomedapp_projects TO anon, authenticated;
DROP POLICY IF EXISTS biomedapp_projects_public_read ON public.biomedapp_projects;
CREATE POLICY biomedapp_projects_public_read ON public.biomedapp_projects
FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.biomedapp_publish_reviewed_project(p_request_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE canonical_id uuid; queued public.review_queue%ROWTYPE; project_row public.biomedapp_projects%ROWTYPE;
BEGIN
  SELECT nullif(setting_value, '')::uuid INTO canonical_id
  FROM public.biomedapp_security_settings WHERE setting_key = 'canonical_owner_id';
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM canonical_id OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = canonical_id AND role = 'owner' AND is_active IS TRUE AND is_suspended IS FALSE
  ) THEN RAISE EXCEPTION 'Canonical owner authorization required'; END IF;

  SELECT * INTO project_row FROM public.biomedapp_projects WHERE request_id = p_request_id;
  IF project_row.id IS NOT NULL THEN
    RETURN jsonb_build_object('id', project_row.id, 'request_id', project_row.request_id, 'title', project_row.title,
      'author', project_row.author, 'uni', project_row.university, 'publishedByUni', project_row.published_by_uni,
      'status', project_row.status, 'problem', project_row.problem, 'tools', project_row.tools);
  END IF;

  SELECT * INTO queued FROM public.review_queue WHERE id::text = p_request_id AND req_type = 'project' FOR UPDATE;
  IF queued.id IS NULL THEN RAISE EXCEPTION 'Pending project request not found'; END IF;
  IF length(btrim(coalesce(queued.payload->>'title', queued.title, ''))) = 0
     OR length(btrim(coalesce(queued.payload->>'author', ''))) = 0 THEN
    RAISE EXCEPTION 'Project title and author are required';
  END IF;

  INSERT INTO public.biomedapp_projects(id, request_id, title, author, university, published_by_uni, status, problem, tools, reviewed_by)
  VALUES (
    'project-' || p_request_id, p_request_id,
    btrim(coalesce(queued.payload->>'title', queued.title)),
    btrim(queued.payload->>'author'),
    coalesce(queued.payload->>'uni', ''),
    coalesce(queued.payload->>'publishedByUni', queued.payload->>'uni', ''),
    coalesce(queued.payload->>'status', ''),
    coalesce(queued.payload->>'problem', ''),
    coalesce(queued.payload->>'tools', ''),
    canonical_id
  ) RETURNING * INTO project_row;
  DELETE FROM public.review_queue WHERE id::text = p_request_id AND req_type = 'project';
  IF NOT FOUND THEN RAISE EXCEPTION 'Project request changed during publication'; END IF;

  RETURN jsonb_build_object('id', project_row.id, 'request_id', project_row.request_id, 'title', project_row.title,
    'author', project_row.author, 'uni', project_row.university, 'publishedByUni', project_row.published_by_uni,
    'status', project_row.status, 'problem', project_row.problem, 'tools', project_row.tools);
END;
$$;
REVOKE ALL ON FUNCTION public.biomedapp_publish_reviewed_project(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.biomedapp_publish_reviewed_project(text) TO authenticated;

COMMIT;
