-- EXPERIMENTAL staging proposal. Seed no scene, no permissions, no live data.
-- Requires the actual Phase 3 section permission schema; never an official migration.
BEGIN;
CREATE TABLE biomed_internal.hospital_layout_scenes (
 scene text PRIMARY KEY CHECK (scene ~ '^[a-z0-9-]{1,48}$'),
 revision integer NOT NULL DEFAULT 0 CHECK (revision>=0),
 draft jsonb NOT NULL DEFAULT '[]',
 published jsonb, published_revision integer,
 CHECK ((published IS NULL)=(published_revision IS NULL))
);
-- Populate only from a reviewed exact scene. Coordinates and footprint sizes use integer millimetres.
-- Each row permits an entire rotated footprint at a particular checked anchor.
CREATE TABLE biomed_internal.hospital_layout_poses (
 scene text NOT NULL REFERENCES biomed_internal.hospital_layout_scenes(scene),
 prototype text NOT NULL CHECK (prototype ~ '^[a-z][a-z0-9-]{0,31}$'),
 x integer NOT NULL CHECK (x BETWEEN -100000 AND 100000 AND x%250=0),
 z integer NOT NULL CHECK (z BETWEEN -100000 AND 100000 AND z%250=0),
 rotation integer NOT NULL CHECK(rotation IN(0,90,180,270)),
 width integer NOT NULL CHECK (width BETWEEN 1 AND 10000),
 depth integer NOT NULL CHECK (depth BETWEEN 1 AND 10000),
 PRIMARY KEY(scene,prototype,x,z,rotation)
);
ALTER TABLE biomed_internal.hospital_layout_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomed_internal.hospital_layout_poses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON biomed_internal.hospital_layout_scenes,biomed_internal.hospital_layout_poses FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION biomed_internal.hospital_layout_validate(p_scene text,p_items jsonb)
RETURNS boolean LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE v jsonb; f record; prior jsonb:='[]'::jsonb; item_id text;
BEGIN
 IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR octet_length(p_items::text)>8192 THEN RETURN false; END IF;
 IF jsonb_array_length(p_items)>20 THEN RETURN false; END IF;
 FOR v IN SELECT * FROM jsonb_array_elements(p_items) LOOP
  IF jsonb_typeof(v) IS DISTINCT FROM 'object' THEN RETURN false; END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(v))<>5
    OR NOT (v ?& array['id','prototype','x','z','rotation'])
    OR jsonb_typeof(v->'id')<>'string' OR jsonb_typeof(v->'prototype')<>'string'
    OR jsonb_typeof(v->'x')<>'number' OR jsonb_typeof(v->'z')<>'number' OR jsonb_typeof(v->'rotation')<>'number'
    OR NOT (v->>'id' ~ '^f[1-9][0-9]{0,5}$') THEN RETURN false; END IF;
  item_id:=v->>'id';
  SELECT a.x,a.z,a.width,a.depth INTO f FROM biomed_internal.hospital_layout_poses a
  WHERE a.scene=p_scene AND a.prototype=v->>'prototype' AND a.x=(v->>'x')::numeric
    AND a.z=(v->>'z')::numeric AND a.rotation=(v->>'rotation')::numeric;
  IF NOT FOUND THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(prior) AS p(id text,x int,z int,w int,d int)
   WHERE p.id=item_id OR (2*abs(p.x-f.x)<p.w+f.width AND 2*abs(p.z-f.z)<p.d+f.depth))
  THEN RETURN false; END IF;
  prior:=prior||jsonb_build_array(jsonb_build_object('id',item_id,'x',f.x,'z',f.z,'w',f.width,'d',f.depth));
 END LOOP;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION biomed_internal.hospital_layout_validate(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.bio_hospital_layout_read(p_scene text,p_draft boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE s biomed_internal.hospital_layout_scenes%ROWTYPE;
BEGIN
 IF public.bio_can('1','view') IS DISTINCT FROM TRUE OR public.bio_available('1') IS DISTINCT FROM TRUE
   OR (p_draft IS TRUE AND (auth.uid() IS NULL OR public.bio_rank() IS NULL OR public.bio_can('1','manage') IS DISTINCT FROM TRUE))
 THEN RETURN NULL; END IF;
 SELECT * INTO s FROM biomed_internal.hospital_layout_scenes WHERE scene=p_scene;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF p_draft IS TRUE THEN RETURN jsonb_build_object('scene',s.scene,'revision',s.revision,'items',s.draft); END IF;
 IF s.published_revision IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('scene',s.scene,'revision',s.published_revision,'items',s.published);
END $$;

CREATE FUNCTION public.bio_hospital_layout_write(p_scene text,p_expected integer,p_op text,p_items jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE s biomed_internal.hospital_layout_scenes%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR public.bio_rank() IS NULL OR public.bio_can('1','manage') IS DISTINCT FROM TRUE
   OR public.bio_can('1','view') IS DISTINCT FROM TRUE OR public.bio_available('1') IS DISTINCT FROM TRUE
 THEN RAISE EXCEPTION 'Hospital layout management required' USING ERRCODE='42501'; END IF;
 IF p_op IS NULL OR p_op NOT IN ('save','publish','unpublish') OR p_expected IS NULL THEN
  RAISE EXCEPTION 'Valid hospital layout operation required' USING ERRCODE='22023';
 END IF;
 IF p_op<>'save' AND public.bio_can('1','publish') IS DISTINCT FROM TRUE
 THEN RAISE EXCEPTION 'Hospital layout publishing required' USING ERRCODE='42501'; END IF;
 SELECT * INTO s FROM biomed_internal.hospital_layout_scenes WHERE scene=p_scene FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM biomed_internal.hospital_layout_poses WHERE scene=p_scene)
 THEN RAISE EXCEPTION 'Scene manifest not installed' USING ERRCODE='55000'; END IF;
 IF s.revision<>p_expected THEN RAISE EXCEPTION 'Hospital layout changed; reread first' USING ERRCODE='55000'; END IF;
 IF p_op='save' THEN
  IF biomed_internal.hospital_layout_validate(p_scene,p_items) IS DISTINCT FROM TRUE
  THEN RAISE EXCEPTION 'Invalid hospital layout' USING ERRCODE='22023'; END IF;
  UPDATE biomed_internal.hospital_layout_scenes SET draft=p_items,revision=revision+1 WHERE scene=p_scene RETURNING * INTO s;
 ELSE
  IF p_items IS NOT NULL THEN RAISE EXCEPTION 'Publish or unpublish uses the saved draft' USING ERRCODE='22023'; END IF;
  IF p_op='publish' AND biomed_internal.hospital_layout_validate(p_scene,s.draft) IS DISTINCT FROM TRUE
  THEN RAISE EXCEPTION 'Draft no longer matches scene manifest' USING ERRCODE='22023'; END IF;
  UPDATE biomed_internal.hospital_layout_scenes SET
     published=CASE WHEN p_op='publish' THEN draft END,
     published_revision=CASE WHEN p_op='publish' THEN revision END,
     revision=revision+1
   WHERE scene=p_scene RETURNING * INTO s;
 END IF;
 RETURN jsonb_build_object('scene',s.scene,'revision',s.revision,'published_revision',s.published_revision);
END $$;
REVOKE ALL ON FUNCTION public.bio_hospital_layout_read(text,boolean),public.bio_hospital_layout_write(text,integer,text,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.bio_hospital_layout_read(text,boolean) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.bio_hospital_layout_write(text,integer,text,jsonb) TO authenticated;
COMMIT;
