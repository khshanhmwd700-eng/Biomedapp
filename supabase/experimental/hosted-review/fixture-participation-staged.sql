-- OPTIONAL: two fictional accounts only. Verify biomedapp_test project ref independently.
-- No actual attendance verification, accreditation, clinical or educational qualification.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.biomedapp_hosted_fixture_ready()') IS NULL
    OR to_regprocedure('public.dot_private_project_fixture_author()') IS NULL
    OR to_regclass('public.biomedapp_hosted_fixture_scope') IS NULL THEN
   RAISE EXCEPTION 'Scoped fictional records fixture is required';
 END IF;
 IF public.biomedapp_hosted_fixture_ready() IS DISTINCT FROM TRUE OR NOT EXISTS (
   SELECT FROM public.biomedapp_hosted_fixture_scope f
   JOIN auth.users o ON o.id=f.owner_id AND o.email='dot-owner@example.invalid' AND o.email_confirmed_at IS NOT NULL
   JOIN auth.users s ON s.id=f.author_id AND s.email='dot-student@university.invalid' AND s.email_confirmed_at IS NOT NULL
   WHERE f.singleton
 ) THEN RAISE EXCEPTION 'Scoped fictional participation fixture mismatch'; END IF;
END $$;
CREATE SCHEMA biomed_fixture_participation;
REVOKE ALL ON SCHEMA biomed_fixture_participation FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE biomed_fixture_participation.receipts (
 serial uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 request_id uuid NOT NULL UNIQUE,
 issuer uuid NOT NULL REFERENCES auth.users(id),
 recipient uuid NOT NULL REFERENCES auth.users(id),
 event text NOT NULL CHECK(char_length(event) BETWEEN 2 AND 140 AND event !~ '[[:cntrl:]]'),
 organizer text NOT NULL CHECK(char_length(organizer) BETWEEN 2 AND 100 AND organizer !~ '[[:cntrl:]]'),
 event_date date NOT NULL CHECK(event_date>=DATE '2000-01-01' AND event_date<DATE '2200-01-01'),
 issued_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX one_participation_per_event ON biomed_fixture_participation.receipts
 (recipient,lower(event),lower(organizer),event_date);
CREATE TABLE biomed_fixture_participation.withdrawals(
 serial uuid PRIMARY KEY REFERENCES biomed_fixture_participation.receipts(serial),
 actor uuid NOT NULL REFERENCES auth.users(id),
 revoked_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE biomed_fixture_participation.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE biomed_fixture_participation.withdrawals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON biomed_fixture_participation.receipts,biomed_fixture_participation.withdrawals
 FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.biomedapp_fixture_participation(cmd jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_who uuid:=public.dot_private_project_fixture_author();
DECLARE v_student uuid; v_owner boolean; v_op text; v_serial uuid; v_request uuid;
DECLARE v_event text; v_organizer text; v_date date; v_out jsonb;
DECLARE forbidden constant text:=U&'\0001\0002\0003\0004\0005\0006\0007\0008\0009\000a\000b\000c\000d\000e\000f\0010\0011\0012\0013\0014\0015\0016\0017\0018\0019\001a\001b\001c\001d\001e\001f\007f\0080\0081\0082\0083\0084\0085\0086\0087\0088\0089\008a\008b\008c\008d\008e\008f\0090\0091\0092\0093\0094\0095\0096\0097\0098\0099\009a\009b\009c\009d\009e\009f\00ad\0600\0601\0602\0603\0604\0605\061c\06dd\070f\0890\0891\08e2\180e\200b\200c\200d\200e\200f\2028\2029\202a\202b\202c\202d\202e\2060\2061\2062\2063\2064\2066\2067\2068\2069\206a\206b\206c\206d\206e\206f\feff\fff9\fffa\fffb\+0110bd\+0110cd\+013430\+013431\+013432\+013433\+013434\+013435\+013436\+013437\+013438\+013439\+01343a\+01343b\+01343c\+01343d\+01343e\+01343f\+01bca0\+01bca1\+01bca2\+01bca3\+01d173\+01d174\+01d175\+01d176\+01d177\+01d178\+01d179\+01d17a\+0e0001\+0e0020\+0e0021\+0e0022\+0e0023\+0e0024\+0e0025\+0e0026\+0e0027\+0e0028\+0e0029\+0e002a\+0e002b\+0e002c\+0e002d\+0e002e\+0e002f\+0e0030\+0e0031\+0e0032\+0e0033\+0e0034\+0e0035\+0e0036\+0e0037\+0e0038\+0e0039\+0e003a\+0e003b\+0e003c\+0e003d\+0e003e\+0e003f\+0e0040\+0e0041\+0e0042\+0e0043\+0e0044\+0e0045\+0e0046\+0e0047\+0e0048\+0e0049\+0e004a\+0e004b\+0e004c\+0e004d\+0e004e\+0e004f\+0e0050\+0e0051\+0e0052\+0e0053\+0e0054\+0e0055\+0e0056\+0e0057\+0e0058\+0e0059\+0e005a\+0e005b\+0e005c\+0e005d\+0e005e\+0e005f\+0e0060\+0e0061\+0e0062\+0e0063\+0e0064\+0e0065\+0e0066\+0e0067\+0e0068\+0e0069\+0e006a\+0e006b\+0e006c\+0e006d\+0e006e\+0e006f\+0e0070\+0e0071\+0e0072\+0e0073\+0e0074\+0e0075\+0e0076\+0e0077\+0e0078\+0e0079\+0e007a\+0e007b\+0e007c\+0e007d\+0e007e\+0e007f';
DECLARE v_saved biomed_fixture_participation.receipts%ROWTYPE;
BEGIN
 SELECT f.author_id,f.owner_id=v_who AND public.biomedapp_is_current_user_owner() IS TRUE
 INTO STRICT v_student,v_owner FROM public.biomedapp_hosted_fixture_scope f WHERE f.singleton;
 IF NOT v_owner AND v_student IS DISTINCT FROM v_who OR jsonb_typeof(cmd) IS DISTINCT FROM 'object'
    OR octet_length(cmd::text)>6000 THEN RAISE EXCEPTION 'Participation operation unavailable' USING ERRCODE='42501'; END IF;
 v_op:=cmd->>'op';
 IF v_op IS NULL OR v_op NOT IN ('ping','list','issue','read','revoke') THEN
  RAISE EXCEPTION 'Unsupported participation operation' USING ERRCODE='22023';
 END IF;
 IF EXISTS(SELECT FROM jsonb_object_keys(cmd) AS x(k) WHERE NOT (x.k=ANY(
  CASE v_op WHEN 'issue' THEN ARRAY['op','request_id','participant','event','organizer','event_date']
   WHEN 'read' THEN ARRAY['op','serial'] WHEN 'revoke' THEN ARRAY['op','serial'] ELSE ARRAY['op'] END
 ))) THEN RAISE EXCEPTION 'Unsupported participation input' USING ERRCODE='22023'; END IF;
 IF v_op='ping' THEN RETURN jsonb_build_object('ready',true); END IF;
 IF v_op IN ('issue','revoke') AND NOT v_owner THEN RAISE EXCEPTION 'Participation operation unavailable' USING ERRCODE='42501'; END IF;
 IF v_op='issue' THEN
  IF (cmd ? 'participant' AND cmd->>'participant' IS DISTINCT FROM 'طالب الاختبار')
     OR coalesce(cmd->>'event_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
  THEN RAISE EXCEPTION 'Valid fictional participation fields required' USING ERRCODE='22023'; END IF;
  v_request:=(cmd->>'request_id')::uuid;
  v_event:=regexp_replace(btrim(cmd->>'event'),'[ ]+',' ','g');
  v_organizer:=regexp_replace(btrim(cmd->>'organizer'),'[ ]+',' ','g');
  v_date:=(cmd->>'event_date')::date;
  IF v_request IS NULL OR v_event IS NULL OR v_organizer IS NULL OR
     char_length(v_event) NOT BETWEEN 2 AND 140 OR char_length(v_organizer) NOT BETWEEN 2 AND 100 OR
     v_date<DATE '2000-01-01' OR v_date>=DATE '2200-01-01' OR
     translate(v_event,forbidden,'')<>v_event OR translate(v_organizer,forbidden,'')<>v_organizer OR v_date>(clock_timestamp() AT TIME ZONE 'UTC')::date THEN
   RAISE EXCEPTION 'Valid fictional participation fields required' USING ERRCODE='22023';
  END IF;
  INSERT INTO biomed_fixture_participation.receipts(request_id,issuer,recipient,event,organizer,event_date)
  VALUES(v_request,v_who,v_student,v_event,v_organizer,v_date) ON CONFLICT DO NOTHING RETURNING * INTO v_saved;
  IF NOT FOUND THEN
   SELECT * INTO v_saved FROM biomed_fixture_participation.receipts r
    WHERE r.request_id=v_request AND r.issuer=v_who AND r.recipient=v_student;
   IF NOT FOUND THEN RAISE EXCEPTION 'Participation already recorded for this event' USING ERRCODE='23505'; END IF;
   IF v_saved.event<>v_event OR v_saved.organizer<>v_organizer OR v_saved.event_date<>v_date THEN
    RAISE EXCEPTION 'Participation request already recorded with different fields' USING ERRCODE='22023';
   END IF;
  END IF;
  v_serial:=v_saved.serial;
 ELSIF v_op IN ('read','revoke') THEN
  v_serial:=(cmd->>'serial')::uuid;
  IF v_serial IS NULL THEN RETURN NULL; END IF;
  IF v_op='revoke' THEN
   INSERT INTO biomed_fixture_participation.withdrawals(serial,actor)
   SELECT r.serial,v_who FROM biomed_fixture_participation.receipts r
    WHERE r.serial=v_serial AND r.issuer=v_who AND r.recipient=v_student ON CONFLICT(serial) DO NOTHING;
  END IF;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('serial',r.serial,'participant','طالب الاختبار',
   'event',r.event,'organizer',r.organizer,'event_date',r.event_date,'issued_at',r.issued_at,
   'status',CASE WHEN w.serial IS NULL THEN 'active' ELSE 'revoked' END) ORDER BY r.issued_at DESC,r.serial),'[]')
 INTO v_out FROM biomed_fixture_participation.receipts r LEFT JOIN biomed_fixture_participation.withdrawals w USING(serial)
 WHERE (r.issuer=v_who OR r.recipient=v_who) AND (v_op='list' OR r.serial=v_serial);
 IF v_op='list' THEN RETURN v_out; END IF;
 RETURN v_out->0;
END $$;
REVOKE ALL ON FUNCTION public.biomedapp_fixture_participation(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.biomedapp_fixture_participation(jsonb) TO authenticated;
COMMIT;
