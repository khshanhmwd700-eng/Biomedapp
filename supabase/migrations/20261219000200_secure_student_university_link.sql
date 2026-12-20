-- Bind university linking to the authenticated account and commit profile plus
-- university data as one transaction. Apply only to a dedicated test project first.
BEGIN;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM public.arab_universities
    WHERE email_domain IS NOT NULL AND btrim(email_domain) <> ''
    GROUP BY lower(btrim(email_domain)) HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate university email domains must be reviewed before enabling secure registration';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS arab_universities_normalized_domain_uidx
ON public.arab_universities (lower(btrim(email_domain)))
WHERE email_domain IS NOT NULL AND btrim(email_domain) <> '';

CREATE OR REPLACE FUNCTION public.register_student_university(
  p_user_id uuid,
  p_academic_email text,
  p_university_name_ar text,
  p_country_ar text,
  p_governorate_ar text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $$
DECLARE
  user_row auth.users%ROWTYPE;
  profile_row public.profiles%ROWTYPE;
  university_row public.arab_universities%ROWTYPE;
  email_value text := lower(btrim(coalesce(p_academic_email, '')));
  domain_value text;
BEGIN
  IF auth.uid() IS NULL OR p_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'University registration must target the authenticated account';
  END IF;
  SELECT * INTO user_row FROM auth.users WHERE id = auth.uid();
  IF user_row.id IS NULL OR user_row.email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'A confirmed account is required';
  END IF;
  SELECT * INTO profile_row FROM public.profiles WHERE id = auth.uid();
  IF profile_row.id IS NULL OR profile_row.is_active IS FALSE OR profile_row.is_suspended IS TRUE THEN
    RAISE EXCEPTION 'An active profile is required';
  END IF;
  IF email_value !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'A valid academic email is required';
  END IF;
  domain_value := lower(btrim(split_part(email_value, '@', 2)));
  IF domain_value = ANY(ARRAY['gmail.com','yahoo.com','hotmail.com','outlook.com','icloud.com','live.com','me.com','aol.com']) THEN
    RAISE EXCEPTION 'Personal email domains cannot be used for university linking';
  END IF;
  IF length(btrim(coalesce(p_university_name_ar, ''))) = 0 OR length(p_university_name_ar) > 160
     OR length(btrim(coalesce(p_country_ar, ''))) = 0 OR length(p_country_ar) > 100
     OR length(btrim(coalesce(p_governorate_ar, ''))) = 0 OR length(p_governorate_ar) > 100 THEN
    RAISE EXCEPTION 'University, country, and governorate are required';
  END IF;

  INSERT INTO public.arab_universities AS current_uni
    (name_ar, email_domain, country_ar, governorate_ar, members_count)
  VALUES
    (btrim(p_university_name_ar), domain_value, btrim(p_country_ar), btrim(p_governorate_ar), 0)
  ON CONFLICT (lower(btrim(email_domain)))
    WHERE email_domain IS NOT NULL AND btrim(email_domain) <> ''
  DO UPDATE SET
    name_ar = coalesce(nullif(current_uni.name_ar, ''), excluded.name_ar),
    country_ar = coalesce(nullif(current_uni.country_ar, ''), excluded.country_ar),
    governorate_ar = coalesce(nullif(current_uni.governorate_ar, ''), excluded.governorate_ar)
  RETURNING * INTO university_row;

  UPDATE public.profiles SET
    university = university_row.name_ar,
    university_name = university_row.name_ar,
    university_id = university_row.id,
    academic_email = email_value,
    country_ar = btrim(p_country_ar),
    governorate_ar = btrim(p_governorate_ar)
  WHERE id = auth.uid()
  RETURNING * INTO profile_row;
  IF profile_row.id IS NULL THEN RAISE EXCEPTION 'Profile link was not saved'; END IF;

  UPDATE public.arab_universities SET members_count = (
    SELECT count(*) FROM public.profiles WHERE university_id = university_row.id
  ) WHERE id = university_row.id;

  RETURN jsonb_build_object(
    'id', university_row.id::text,
    'name_ar', university_row.name_ar,
    'email_domain', university_row.email_domain,
    'country_ar', university_row.country_ar,
    'governorate_ar', university_row.governorate_ar
  );
END;
$$;

REVOKE ALL ON FUNCTION public.register_student_university(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_student_university(uuid, text, text, text, text) TO authenticated;

COMMIT;
